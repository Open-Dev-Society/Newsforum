import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { getDb, resetDbForTests } from "@/db";
import { POST as subscribe } from "@/app/api/subscribe/route";
import { firstIssue } from "@/newsletter/first-issue";
import { deliver } from "@/newsletter/deliver";
import { renderIssue } from "@/newsletter/message";
import { launchCutoff, publicOrigin } from "@/newsletter/launch";
import { published } from "@/lib/press/editorial";
import { rememberCampaign, channels } from "@/lib/acquisition";
const deliverable = { ...firstIssue, sample: false };
const origin = "https://letters.example.org";
async function add(email: string, source = "x") {
  const res = await subscribe(
    new Request(origin + "/api/subscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, source }),
    }),
  );
  expect(res.ok).toBe(true);
}
beforeEach(() => {
  vi.stubEnv("NEON_DATABASE_URL", "");
  vi.stubEnv("PUBLICATION_STORE", "sqlite");
  vi.stubEnv("DATABASE_PATH", ":memory:");
  resetDbForTests();
});
afterEach(() => {
  resetDbForTests();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("keeps 001 private in production until release and shares copy across email and web", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("FRIDAY_MERGE_001", "");
  expect((await published()).editions.some((e) => e.slug === firstIssue.slug)).toBe(false);
  vi.stubEnv("FRIDAY_MERGE_001", "1");
  const [web, sample] = (await published()).editions;
  expect(web.number).toBe(1);
  expect(sample.sample).toBe(true);
  expect(sample.number).toBe(0);
  const message = renderIssue(web, origin, "preview");
  expect(message.subject).toContain("001");
  expect(web.sections).toHaveLength(5);
  expect(web.sections.every((s) => s.href.startsWith("https://"))).toBe(true);
  expect(message.html).toContain(web.cover!.src);
  const example = web.sections.find((section) => section.example)!.example!;
  expect(message.html).toContain(example.code.split("\n")[0]);
  expect(message.text).toContain(example.code);
  expect(message.html).not.toContain("Preview a placement");
  expect(message.html).toContain(origin + "/newsletter/" + firstIssue.slug);
  for (const section of firstIssue.sections) {
    expect(message.text).toContain(section.title);
    expect(message.html).toContain(section.title);
  }
  for (const invalid of [
    "http://localhost:3000",
    "https://127.0.0.1",
    "https://name:password@domain.tld",
    "example.com",
  ])
    expect(publicOrigin(invalid)).toBe(false);
});
it("makes one provider call when two workers start issue 001 together", async () => {
  await add("reader@reader.invalid");
  const send = vi.fn(async () => {
    await new Promise((r) => setTimeout(r, 10));
    return "test-receipt";
  });
  const result = await Promise.all([
    deliver(deliverable, origin, send),
    deliver(deliverable, origin, send),
  ]);
  expect(result.sort()).toEqual([0, 1]);
  expect(send).toHaveBeenCalledTimes(1);
});
it("keeps a missing receipt for review and excludes new, internal and unsubscribed readers on retry", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  await add("reader@reader.invalid");
  await add("internal@example.org");
  await add("gone@reader.invalid");
  const db = getDb().sqlite;
  db.prepare("UPDATE subscribers SET status='unsubscribed' WHERE email=?").run(
    "gone@reader.invalid",
  );
  const cutoff = await launchCutoff();
  const send = vi.fn(async () => {
    throw Error("lost receipt");
  });
  await expect(
    deliver(deliverable, origin, send, { until: cutoff, excludeInternal: true }),
  ).rejects.toThrow("Delivery stopped");
  vi.advanceTimersByTime(2000);
  await add("new@reader.invalid");
  expect(await launchCutoff()).toBe(cutoff);
  expect(
    await deliver(deliverable, origin, send, { until: await launchCutoff(), excludeInternal: true }),
  ).toBe(0);
  expect(send).toHaveBeenCalledTimes(1);
  expect(db.prepare("SELECT status FROM newsletter_deliveries").all()).toEqual([
    { status: "review" },
  ]);
});
it("keeps first-touch attribution across navigation and ignores unknown sources", async () => {
  const saved = new Map();
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => saved.get(k),
    setItem: (k: string, v: string) => saved.set(k, v),
  });
  for (const channel of channels) {
    saved.clear();
    expect(rememberCampaign(new URLSearchParams("utm_source=" + channel))).toBe(channel);
    expect(rememberCampaign(new URLSearchParams("utm_source=partner"))).toBe(channel);
    expect(rememberCampaign(new URLSearchParams())).toBe(channel);
    await add(channel + "@example.org", channel);
    await add(channel + "@example.org", "forum");
  }
  await add("other@example.org", "untrusted");
  expect(
    getDb().sqlite.prepare("SELECT source FROM subscribers ORDER BY id").pluck().all(),
  ).toEqual([...channels, "website"]);
});

it("shows the three plans around the lead and never sends example placements", async () => {
  const { previewIssue } = await import("@/lib/sponsor-preview");
  const demo = previewIssue(firstIssue, "all");
  const msg = renderIssue(demo, origin, "preview");
  for (const body of [msg.html, msg.text]) {
    const order = [
      "Example · Presented by",
      "Which step made your agent slow?",
      firstIssue.sections[0].paragraphs[0].slice(0, 22),
      "What happens when a pod runs out of memory?",
      firstIssue.sections[1].paragraphs[0].slice(0, 22),
    ].map((s) => body.indexOf(s));
    expect(order.every((pos, index) => pos > (order[index - 1] ?? -1))).toBe(true);
    expect(body).toContain("/sponsor?plan=featured#campaign");
    expect(body).toContain("/sponsor?plan=title#campaign");
  }
  expect(previewIssue(firstIssue, "title").sponsor).toBeUndefined();
  expect(previewIssue(firstIssue, "featured").titleSponsor).toBeUndefined();
  const exclusive = previewIssue(firstIssue, "exclusive");
  expect(exclusive.sponsor?.company).toBe(exclusive.titleSponsor?.company);
  expect(exclusive.sponsor?.copy).not.toBe(exclusive.titleSponsor?.copy);
  expect(renderIssue(firstIssue, origin, "preview").html).not.toContain("Trace Studio");
  await expect(deliver(demo, origin, vi.fn())).rejects.toThrow("Sample issues cannot be sent");
});

it("keeps the quiz interactive on the web and confirms email feedback before storing one vote", async () => {
  const { NextRequest } = await import("next/server");
  const { POST: feedback } = await import("@/app/api/newsletter/feedback/route");
  const { letter } = await import("@/newsletter/letter");
  const { previewIssue } = await import("@/lib/sponsor-preview");
  vi.stubEnv("FRIDAY_MERGE_001", "1");
  const mail = renderIssue(previewIssue(firstIssue, "all"), origin, "preview");
  const order = [
    "merge-masthead.png",
    "trace-studio.png",
    "Welcome to",
    "trace-banner.png",
    "Job openings",
    firstIssue.cover!.src,
    "Runtime Lab",
    "Quick check",
    "Key takeaways",
    "Did this week",
    "Unsubscribe",
  ].map((k) => mail.html.indexOf(k));
  expect(order.every((pos, index) => pos > (order[index - 1] ?? -1))).toBe(true);
  expect(mail.html).not.toContain("<form");
  expect(mail.html).toContain("feedback=yes#feedback");
  expect(letter(firstIssue, origin, { online: true, answer: "2" }).html).toContain("Correct.");
  expect(letter(firstIssue, origin, { online: true, answer: "3" }).html).toContain("Try again.");
  const submit = (vote: string, cookie = "", from = origin) =>
    feedback(
      new NextRequest(origin + "/api/newsletter/feedback", {
        method: "POST",
        headers: { origin: from, cookie },
        body: new URLSearchParams({ issue: firstIssue.slug, vote }),
      }),
    );
  expect((await submit("yes", "", "https://outside.invalid")).status).toBe(403);
  expect((await submit("other")).status).toBe(400);
  const saved = await submit("yes");
  expect(saved.status).toBe(303);
  const cookie = saved.headers.get("set-cookie")!.split(";")[0];
  expect((await submit("no", cookie)).status).toBe(303);
  expect(getDb().sqlite.prepare("SELECT issue,vote FROM desk_feedback").all()).toEqual([
    { issue: firstIssue.slug, vote: "no" },
  ]);
});
