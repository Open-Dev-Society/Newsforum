import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { resetDbForTests } from "@/db";
import * as pgModule from "@/db/pg";
import { pressMigration } from "@/db/press-schema";
import { one, rows, utc } from "@/lib/press/store";
import { approveCreative, leadById, reserve, release } from "@/lib/press/campaigns";
import {
  draftById,
  nextFriday,
  published,
  saveDraft,
  schedule,
  weeklyDraft,
} from "@/lib/press/editorial";
import { overview } from "@/lib/press/metrics";
import { paidCheckout, recordRefund } from "@/lib/press/billing";
import { mailEvent } from "@/newsletter/provider";
import { tick } from "@/newsletter/worker";
import { POST as subscribe } from "@/app/api/subscribe/route";
import { POST as preferences } from "@/app/api/press/preferences/route";
import { GET as click } from "@/app/api/press/click/route";
import { POST as run } from "@/app/api/press/run/route";
import { POST as hooks } from "@/app/api/hooks/stripe/route";
import { POST as mail } from "@/app/api/hooks/mail/route";
import { POST as admin } from "@/app/api/admin/route";
import { POST as sponsor } from "@/app/api/sponsor/route";
import { currentAdmin } from "@/lib/press/admin";
vi.mock("@/lib/press/admin", () => ({ currentAdmin: vi.fn(async () => null) }));
const origin = "https://example.org";
function json(input: Record<string, unknown>) {
  return new Request(origin, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}
function form(data: Record<string, string>, source = origin) {
  return new Request(origin, {
    method: "POST",
    headers: { origin: source },
    body: new URLSearchParams(data),
  });
}
const add = (email: string, ref?: string) => subscribe(json({ email, ref, source: "openstock" }));
const draft = {
  kind: "issue",
  title: "My newsletter",
  intro: "Hello!",
  body: "## Intro\nA test paragraph.\nhttps://example.org/first",
  subjectB: "Second version",
  segment: "",
};
async function create(segment = "") {
  const id = await saveDraft({ ...draft, segment }, "editor");
  return (await draftById(id!))!;
}
async function lead(placement = "exclusive", run = "four") {
  const result = await sponsor(
    json({
      company: "Test studio",
      email: "qa@example.org",
      brief: "A sponsor prospect",
      placement,
      run,
    }),
  );
  expect(result.status).toBe(201);
  return (await leadById(
    Number((await one("SELECT MAX(id) AS id FROM press.sponsor_inquiries"))!.id),
  ))!;
}
const ad = {
  company: "Test studio",
  copy: "Hello",
  second: "Learn more",
  label: "Try",
  url: "https://example.org/project",
};
beforeEach(() => {
  resetDbForTests();
  vi.stubEnv("DATABASE_PATH", ":memory:");
  vi.stubEnv("PUBLICATION_STORE", "sqlite");
  for (const key of [
    "PRESS_WELCOME",
    "PRESS_ENABLE_SENDING",
    "PRESS_AUTO_DRAFT",
    "PRESS_TRACK_CLICKS",
    "PRESS_WORKER_SECRET",
    "PUBLICATION_STAFF_EMAILS",
    "RESEND_WEBHOOK_SECRET",
    "STRIPE_WEBHOOK_SECRET",
  ])
    vi.stubEnv(key, "");
  vi.mocked(currentAdmin).mockResolvedValue(null);
});
afterEach(() => {
  resetDbForTests();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
describe("Publisher desk", () => {
  it("rejects anonymous, cross-origin and unsigned actions", async () => {
    expect((await admin(form({ action: "weekly" }))).status).toBe(403);
    vi.mocked(currentAdmin).mockResolvedValue({ id: "a", username: "editor" });
    expect((await admin(form({ action: "weekly" }, "https://other.example"))).status).toBe(403);
    expect((await run(form({}))).status).toBe(403);
    vi.stubEnv("PRESS_WORKER_SECRET", "x".repeat(32));
    expect(
      (
        await run(
          new Request(origin, {
            method: "POST",
            headers: { authorization: "Bearer " + "x".repeat(32) },
          }),
        )
      ).status,
    ).toBe(503);
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fake");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_local");
    vi.stubEnv("RESEND_WEBHOOK_SECRET", "whsec_dGVzdA==");
    expect((await hooks(json({}))).status).toBe(400);
    expect((await mail(json({}))).status).toBe(400);
  });
  it("keeps weekly drafts private, prevents stale edits and double scheduling", async () => {
    const id = await weeklyDraft("a");
    expect(await weeklyDraft("a")).toBeUndefined();
    const d = (await draftById(id!))!;
    expect((await published()).editions.find((i) => i.slug === d.slug)).toBeUndefined();
    await expect(schedule(d, nextFriday())).rejects.toThrow(/editorial notes/);
    expect(d.document).not.toContain("/story/");
    await saveDraft({ ...draft, id, revision: d.revision }, "a");
    await schedule((await draftById(id!))!, nextFriday());
    await expect(saveDraft({ ...draft, id, revision: d.revision }, "a")).rejects.toThrow(/locked/);
    await expect(schedule(await create(), nextFriday())).rejects.toThrow(/already scheduled/);
  });
  it("uses first-touch referrals, preferences and one welcome per signup", async () => {
    vi.stubEnv("PRESS_WELCOME", "1");
    await add("author@site.dev");
    const link = await one<{ referral: string }>("SELECT referral FROM press.subscribers");
    await add("friend@site.dev", link!.referral);
    await add("friend@site.dev");
    const friend = await one<{ preferences_token: string; referred_by: string }>(
      "SELECT * FROM press.subscribers WHERE id=2",
    );
    expect(friend!.referred_by).toBe(link!.referral);
    expect(
      (await preferences(form({ token: friend!.preferences_token, topic: "Dev" }))).status,
    ).toBe(303);
    const send = vi.fn(async (_to: string, _msg: { html: string; subject: string }) => "receipt");
    await tick(origin, send);
    await tick(origin, send);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][1].html).not.toContain("_welcome");
    expect(send.mock.calls[0][1].subject).toBe("Welcome to The Friday Merge");
    const when = nextFriday();
    await schedule(await create("Dev"), when);
    await tick(origin, send, when);
    expect(send).toHaveBeenCalledTimes(3);
    expect(send.mock.calls[2][0]).toBe("friend@site.dev");
    expect(send.mock.calls[2][1].subject).toBe(draft.subjectB);
  });
  it("deduplicates clicks, suppresses bounces and counts delivered receipts separately", async () => {
    vi.stubEnv("PRESS_TRACK_CLICKS", "1");
    await add("reader@site.dev");
    await add("staff@example.org");
    const d = await create();
    const when = nextFriday();
    await schedule(d, when);
    const send = vi.fn(async (to: string) => "id-" + to);
    await Promise.all([tick(origin, send, when), tick(origin, send, when)]);
    expect(send).toHaveBeenCalledTimes(2);
    const token = (await one(
      "SELECT tracking FROM press.newsletter_deliveries WHERE subscriber_id=1",
    ))!.tracking;
    for (let i = 0; i < 2; i++) {
      const res = await click(new Request(origin + "/api/press/click?t=" + token + "&k=section0"));
      expect(res.headers.get("location")).toBe(origin + "/first");
    }
    expect(await rows("SELECT * FROM press.desk_clicks")).toHaveLength(1);
    expect((await overview()).stats).toMatchObject({
      active: 1,
      delivered: 0,
      accepted: 1,
      clicked: 1,
    });
    await mailEvent("email.delivered", "id-reader@site.dev");
    await mailEvent("email.bounced", "id-reader@site.dev");
    await add("reader@site.dev");
    expect((await overview()).stats).toMatchObject({ active: 0, delivered: 1 });
  });
  it("pauses on ambiguous sends and resumes only the untouched recipients", async () => {
    await add("a@site.dev");
    await add("b@site.dev");
    const d = await create();
    const when = nextFriday();
    await schedule(d, when);
    await expect(
      tick(
        origin,
        async () => {
          throw Error("timeout");
        },
        when,
      ),
    ).rejects.toThrow("stopped");
    const paused = (await draftById(d.id))!;
    expect(paused.state).toBe("review");
    vi.mocked(currentAdmin).mockResolvedValue({ id: "a", username: "editor" });
    await admin(form({ action: "resume", id: String(d.id), revision: String(paused.revision) }));
    const send = vi.fn(async (to: string) => to);
    await tick(origin, send, when);
    expect(send.mock.calls.map((c) => c[0])).toEqual(["b@site.dev"]);
  });
  it("reserves all dates or none and locks ad copy when scheduled", async () => {
    const start = nextFriday().slice(0, 10);
    const small = await lead("featured", "single"),
      big = await lead();
    expect(big.amount).toBe(324000);
    await reserve(small, new Date(Date.parse(start) + 7 * 86400000).toISOString().slice(0, 10));
    await expect(reserve(big, start)).rejects.toThrow(/taken/);
    expect(await rows("SELECT * FROM press.desk_slots")).toHaveLength(1);
    await release(small.id);
    await reserve(big, start);
    expect(await rows("SELECT * FROM press.desk_slots")).toHaveLength(8);
    const d = await create();
    await expect(schedule(d, nextFriday())).rejects.toThrow(/Approve/);
    await approveCreative(big, ad);
    await schedule(d, nextFriday());
    await expect(release(big.id)).rejects.toThrow(/locked/);
    const saved = JSON.parse((await draftById(d.id))!.document);
    expect(saved.sponsor.copy).toBe(ad.second);
    expect(saved.titleSponsor.copy).toBe(ad.copy);
  });
  it("excludes test payments, rejects mismatches and applies cumulative refunds once", async () => {
    const a = await lead("title", "single"),
      b = await lead("title", "single");
    for (const l of [a, b]) {
      await rows(
        "INSERT INTO press.desk_orders(inquiry,amount,session_id,updated) VALUES(?,?,?,?)",
        [l.id, l.amount, "receipt" + l.id, utc()],
      );
      const receipt = {
        amount_total: l.amount,
        currency: "usd",
        payment_status: "paid",
        payment_intent: "pi" + l.id,
        id: "receipt" + l.id,
        livemode: l.id === b.id,
      };
      expect(await paidCheckout({ ...receipt, amount_total: 50 }, null, utc())).toBe(false);
      expect(await paidCheckout(receipt, null, utc())).toBe(true);
    }
    expect((await overview()).stats.net).toBe(50000);
    for (const n of [10000, 10000, 5000]) await recordRefund("pi" + b.id, n);
    expect((await overview()).stats.net).toBe(40000);
  });
  it("runs the migration twice and exercises publication workflows on isolated PostgreSQL", async () => {
    const pg = new PGlite();
    try {
      for (let i = 0; i < 2; i++) await pg.exec("BEGIN;" + pressMigration + "COMMIT;");
      vi.spyOn(pgModule, "getPgDb").mockReturnValue({
        sql: { unsafe: async (sql: string, args: unknown[]) => (await pg.query(sql, args)).rows },
      } as unknown as ReturnType<typeof pgModule.getPgDb>);
      vi.stubEnv("PUBLICATION_STORE", "postgres");
      expect((await add("reader@site.dev")).status).toBe(200);
      const l = await lead();
      await reserve(l, nextFriday().slice(0, 10));
      await approveCreative(l, ad);
      const d = await create("AI");
      const when = nextFriday();
      await schedule(d, when);
      expect((await tick(origin, async () => "id", when)).sent).toBe(1);
      expect(Number((await overview()).stats.accepted)).toBe(1);
      expect((await published()).editions[0].slug).toBe(d.slug);
    } finally {
      await pg.close();
    }
  }, 30000);
});

it("prepares drafts without enabling sends and never publishes with a missing sender", async () => {
  vi.stubEnv("PRESS_WORKER_SECRET", "q".repeat(32));
  vi.stubEnv("PRESS_AUTO_DRAFT", "1");
  vi.stubEnv("NEWSLETTER_FROM", "");
  const runDraft = () =>
    run(
      new Request(origin + "/api/press/run?mode=draft", {
        method: "POST",
        headers: { authorization: "Bearer " + "q".repeat(32) },
      }),
    );
  expect(await (await runDraft()).json()).toEqual({ created: true });
  expect(await (await runDraft()).json()).toEqual({ created: false });
  const d = await create();
  const when = nextFriday();
  await schedule(d, when);
  await expect(tick(origin, undefined, when)).rejects.toThrow(/verified sender/);
  expect((await draftById(d.id))!.published).toBeNull();
});
it("continues after the first 40, rechecks suppression and leaves no readers behind", async () => {
  for (let i = 0; i < 43; i++) await add("reader" + i + "@site.dev");
  const d = await create();
  const when = nextFriday();
  await schedule(d, when);
  const send = vi.fn(async (to: string) => {
    if (to === "reader0@site.dev")
      await rows("UPDATE press.subscribers SET status='unsubscribed' WHERE id=3");
    return to;
  });
  expect(await tick(origin, send, when)).toEqual({ sent: 39, finished: 0 });
  expect(await tick(origin, send, when)).toEqual({ sent: 3, finished: 1 });
  expect(new Set(send.mock.calls.map((c) => c[0])).size).toBe(42);
  expect(send.mock.calls.map((c) => c[0])).not.toContain("reader2@site.dev");
});
