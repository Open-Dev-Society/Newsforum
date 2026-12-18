import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import nodemailer from "nodemailer";
import { getDb, resetDbForTests } from "@/db";
import { editions } from "@/lib/editions";
import { sponsorReport } from "@/newsletter/sponsor-report";
import { deliver } from "@/newsletter/deliver";
import { renderIssue } from "@/newsletter/message";
import { POST as subscribe } from "@/app/api/subscribe/route";
import { POST as unsubscribe } from "@/app/api/unsubscribe/route";
import { POST as sponsor } from "@/app/api/sponsor/route";
import { GET as search } from "@/app/api/search/route";
const origin = "https://example.org";
const issue = { ...editions[0], sample: false };
function request(fields: Record<string, string>) {
  return new Request(origin, {
    method: "POST",
    body: JSON.stringify(fields),
    headers: { "content-type": "application/json" },
  });
}
const add = (email = "test@example.org", source = "website") =>
  subscribe(request({ email, source }));
function optOut(url: string) {
  return unsubscribe(
    new Request(url, {
      method: "POST",
      body: new URLSearchParams({ "List-Unsubscribe": "One-Click" }),
    }),
  );
}
describe("Weekly newsletter", () => {
  const original = process.env.DATABASE_PATH;
  beforeEach(() => {
    resetDbForTests();
    process.env.DATABASE_PATH = ":memory:";
  });
  afterEach(() => {
    resetDbForTests();
    if (original === undefined) delete process.env.DATABASE_PATH;
    else process.env.DATABASE_PATH = original;
  });
  it("shows issues in search and keeps editorial routes unique", async () => {
    const { items } = await (await search(new Request(origin + "/api/search?q=Datasette"))).json();
    expect(items[0]).toMatchObject({ isIssue: true, slug: issue.slug });
    expect(new Set(editions.map((i) => i.slug)).size).toBe(editions.length);
    for (const i of editions)
      expect(new Set(i.sections.map((s) => s.id)).size).toBe(i.sections.length);
  });
  it("previews a labeled sponsor in both email formats and escapes copy", async () => {
    const message = renderIssue(
      {
        ...issue,
        sponsor: {
          company: "A & B",
          copy: "Hello <world>",
          url: "https://example.org/tool",
          label: "Try it",
        },
      },
      origin,
      "test",
    );
    expect(message.text).toContain("Sponsored — A & B");
    expect(message.html).toContain("Hello &lt;world&gt;");
    expect(message.html).toContain(origin + "/newsletter/" + issue.slug);
    const transport = nodemailer.createTransport({ streamTransport: true, buffer: true });
    const result = await transport.sendMail({
      ...message,
      from: "editor@example.org",
      to: "test@example.org",
    });
    const mime = result.message.toString();
    expect(mime).toContain("multipart/alternative");
    expect(mime).toContain("List-Unsubscribe-Post: List-Unsubscribe=One-Click");
    expect(mime).toContain("List-Unsubscribe: <https://example.org/api/unsubscribe?token=test>");
  });
  it("never sends samples or drafts to real recipients and rejects non-HTTPS links", async () => {
    const send = vi.fn();
    await add();
    await expect(deliver({ ...issue, sample: true }, origin, send)).rejects.toThrow("Sample");
    await expect(deliver(issue, "http://localhost", send)).rejects.toThrow("HTTPS");
    expect(send).not.toHaveBeenCalled();
  });
  it("preserves signup source, deduplicates deliveries and honors opt-out even after duplicate signup", async () => {
    await add("test@example.org", "openstock");
    await add();
    const { sqlite } = getDb();
    expect(sqlite.prepare("SELECT source FROM subscribers").get()).toEqual({ source: "openstock" });
    const send = vi.fn(async (_email: string, _message: ReturnType<typeof renderIssue>) => {});
    expect(await deliver(issue, origin, send)).toBe(1);
    expect(await deliver(issue, origin, send)).toBe(0);
    const url = send.mock.calls[0][1].list.unsubscribe;
    expect((await optOut(url + "z")).status).toBe(400);
    expect((await optOut(url)).status).toBe(200);
    expect((await optOut(url)).status).toBe(200);
    await add();
    expect(await deliver({ ...issue, slug: "another-issue" }, origin, send)).toBe(0);
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("leaves ambiguous SMTP failures for review and skips them when the run resumes", async () => {
    await add();
    await add("two@example.org");
    await expect(
      deliver(issue, origin, async () => {
        throw new Error("interrupted");
      }),
    ).rejects.toThrow("Delivery stopped");
    const send = vi.fn();
    expect(await deliver(issue, origin, send)).toBe(1);
    expect(send.mock.calls[0][0]).toBe("two@example.org");
    expect(
      getDb()
        .sqlite.prepare("SELECT status FROM newsletter_deliveries WHERE subscriber_id=1")
        .get(),
    ).toEqual({ status: "review" });
  });
  it("saves the sponsor draft and rejects invalid destinations", async () => {
    const payload = {
      company: "Demo",
      email: "demo@example.org",
      brief: "Campaign for a Friday",
      copy: "Build a test app",
      label: "Get started",
      url: origin,
    };
    expect((await sponsor(request({ ...payload, url: "javascript:bad" }))).status).toBe(400);
    expect((await sponsor(request(payload))).status).toBe(201);
    const stored = getDb().sqlite.prepare("SELECT brief FROM sponsor_inquiries").get() as {
      brief: string;
    };
    for (const value of [payload.copy, payload.label, payload.url])
      expect(stored.brief).toContain(value);
  });
  it("orders approved placements around the lead in HTML and plain text", () => {
    const titleSponsor = { company: "A & B", copy: "Opening message", label: "Demo", url: origin };
    const sponsor = { ...titleSponsor, copy: "Second message" };
    const message = renderIssue({ ...issue, titleSponsor, sponsor }, origin, "test");
    for (const format of [message.html, message.text]) {
      const markers = [
        "Presented by",
        "Opening message",
        issue.sections[0].title,
        "Second message",
        issue.sections[1].title,
      ];
      const indices = markers.map((marker) => format.indexOf(marker));
      expect(indices.every((i) => i >= 0)).toBe(true);
      expect(indices).toEqual([...indices].sort((a, b) => a - b));
    }
    const titleOnly = renderIssue({ ...issue, titleSponsor }, origin, "test");
    expect(titleOnly.html).toContain("A &amp; B");
    expect(titleOnly.text).not.toContain("Preview a placement");
    expect(() =>
      renderIssue(
        { ...issue, titleSponsor: { ...titleSponsor, url: "javascript:bad" } },
        origin,
        "test",
      ),
    ).toThrow("Invalid newsletter link");
  });

  it("validates the chosen package and records server-calculated rates privately", async () => {
    const payload = {
      company: "Demo",
      email: "private@example.org",
      brief: "A winter product launch",
      placement: "title",
      run: "four",
      price: "1",
    };
    for (const invalid of [{ placement: "unknown" }, { run: "monthly" }, { run: "" }]) {
      expect((await sponsor(request({ ...payload, ...invalid }))).status).toBe(400);
    }
    for (const [placement, run, cost] of [
      ["title", "four", "$1,800"],
      ["featured", "four", "$900"],
      ["exclusive", "four", "$3,240"],
      ["title", "single", "$500"],
      ["featured", "single", "$250"],
      ["exclusive", "single", "$900"],
    ]) {
      expect((await sponsor(request({ ...payload, placement, run }))).status).toBe(201);
      const row = getDb()
        .sqlite.prepare("SELECT brief FROM sponsor_inquiries ORDER BY id DESC LIMIT 1")
        .get() as { brief: string };
      expect(row.brief).toContain(cost + " USD");
      expect(row.brief).toContain(run === "single" ? "One Friday" : "Four Fridays");
    }
    await add();
    await deliver(issue, origin, async () => {});
    const summary = await sponsorReport();
    expect(summary).toContain("Active newsletter subscriptions — 1");
    expect(summary).toContain('"accepted": 1');
    expect(summary).not.toContain(payload.email);
    expect(summary).not.toContain(payload.brief);
    expect(await sponsorReport("1")).toContain(payload.email);
    expect(await sponsorReport("1")).toContain("Title sponsor");
    await expect(sponsorReport("-1")).rejects.toThrow();
  });
});
