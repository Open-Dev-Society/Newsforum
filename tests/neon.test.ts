import { randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { expect, it, vi, afterEach, beforeEach } from "vitest";
import { getMigrations } from "better-auth/db/migration";
import { authOptions, closeAuth, getAuth } from "@/lib/auth/server";
import { authFeatures, useBetterAuth } from "@/lib/auth/config";
import { POST as handle } from "@/app/api/auth/[...all]/route";
import { communityMigration } from "@/db/pg/community-schema";
import { pressMigration } from "@/db/press-schema";
import * as neon from "@/db/pg/neon";
import { resetDbForTests } from "@/db";
import { createKey, authorizeAgent, listKeys } from "@/lib/agent-keys";
import {
  getForumThreads,
  getStories,
  getTopCommentPreviews,
  getSavedStories,
  getPolls,
  getLastSyncInfo,
  saveWatchlist,
  getWatchlist,
} from "@/db/queries";
import { POST as publish } from "@/app/api/stories/route";
import { POST as reply, PATCH as vote } from "@/app/api/comments/route";
import { POST as poll } from "@/app/api/polls/route";
import { POST as bookmark } from "@/app/api/bookmarks/route";
import { POST as react } from "@/app/api/reactions/route";
import * as member from "@/lib/member";
import { rows } from "@/lib/press/store";

const origin = "http://localhost:3000";
const credentials = {
  name: "reader",
  email: "reader@example.test",
  password: "disposable-password",
};
function request(body: object, path = "sign-up/email", cookie = "") {
  return new Request(origin + "/api/auth/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", origin, cookie },
    body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.stubEnv("NEON_DATABASE_URL", "");
  vi.stubEnv("AUTH_PROVIDER", "better-auth");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", origin);
  vi.stubEnv("BETTER_AUTH_SECRET", randomBytes(32).toString("hex"));
  vi.stubEnv("DATABASE_PATH", ":memory:");
  for (const name of [
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GITHUB_CLIENT_ID",
    "GITHUB_CLIENT_SECRET",
  ])
    vi.stubEnv(name, "dummy");
  resetDbForTests();
});
afterEach(async () => {
  await closeAuth();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  resetDbForTests();
});
async function migrate() {
  const plan = await getMigrations(authOptions());
  expect(plan.schemaProblems).toHaveLength(0);
  await plan.runMigrations();
}
it("keeps unconfigured providers unavailable and never falls back to a different identity store", async () => {
  vi.stubEnv("GITHUB_CLIENT_SECRET", "");
  expect(authFeatures().github).toBe(false);
  vi.stubEnv("BETTER_AUTH_SECRET", "");
  expect(useBetterAuth()).toBe(true);
  expect((await handle(request(credentials))).status).toBe(404);
});
it("creates, signs out, revokes the old session, and signs back in with email", async () => {
  await migrate();
  const signup = await handle(request(credentials));
  expect(signup.status).toBe(200);
  const cookie = signup.headers.get("set-cookie")!.split(";")[0];
  const headers = new Headers({ cookie });
  expect((await getAuth().api.getSession({ headers }))?.user.name).toBe("reader");
  expect((await handle(request({}, "sign-out", cookie))).ok).toBe(true);
  expect(await getAuth().api.getSession({ headers })).toBeNull();
  expect(
    (await handle(request({ ...credentials, password: "wrong-password" }, "sign-in/email"))).ok,
  ).toBe(false);
  expect((await handle(request(credentials, "sign-in/email"))).ok).toBe(true);
});
it("generates both provider redirects and rejects off-site return URLs", async () => {
  await migrate();
  for (const [provider, host] of [
    ["google", "accounts.google.com"],
    ["github", "github.com"],
  ]) {
    const params = { provider, callbackURL: origin + "/forum", disableRedirect: true };
    const res = await handle(request(params, "sign-in/social"));
    expect(res.ok).toBe(true);
    const url = new URL((await res.json()).url);
    expect(url.hostname).toBe(host);
    expect(url.searchParams.get("redirect_uri")).toBe(origin + "/api/auth/callback/" + provider);
    expect(url.searchParams.get("state")).toBeTruthy();
    expect(
      (
        await handle(
          request({ ...params, callbackURL: "https://outside.invalid/" }, "sign-in/social"),
        )
      ).ok,
    ).toBe(false);
  }
});
it("runs auth, the publication and community writes on the same disposable PostgreSQL database", async () => {
  const pg = new PGlite();
  // Supply pg's driver interface with a real in-memory PostgreSQL engine, without networking.
  const pool = new Pool();
  const query = async (text: string, values: unknown[] = []) => {
    const result = await pg.query(text, values);
    return {
      ...result,
      rowCount: result.affectedRows,
      command: text.trim().split(/\s/)[0].toUpperCase(),
    };
  };
  Object.assign(pool, { query, connect: async () => ({ query, release: () => {} }) });
  vi.spyOn(neon, "neonPool").mockReturnValue(pool);
  vi.stubEnv("NEON_DATABASE_URL", "postgresql://example.invalid/test");
  vi.stubEnv("AUTH_PROVIDER", "");
  try {
    for (let i = 0; i < 2; i++) {
      await pg.exec("BEGIN;" + communityMigration + pressMigration + "COMMIT;");
      await migrate();
    }
    const signup = await handle(request(credentials));
    expect(signup.status).toBe(200);
    const cookie = signup.headers.get("set-cookie")!.split(";")[0];
    const session = await getAuth().api.getSession({ headers: new Headers({ cookie }) });
    const id = session!.user.id;
    vi.spyOn(member, "requireMember").mockResolvedValue({ member: { id, username: "reader" } });
    expect(
      await rows("select * from press.subscribers where email=?", [credentials.email]),
    ).toEqual([]);
    const response = await publish(
      request({ title: "How do we test Postgres?", summary: "Testing the entire publication." }),
    );
    expect(response.status).toBe(201);
    const storyId = (await response.json()).story.id;
    expect(await getForumThreads(true)).toHaveLength(1);
    const result = await reply(request({ storyId, body: "Try PostgreSQL in WASM." }));
    const commentId = (await result.json()).comment.id;
    for (let i = 0; i < 2; i++)
      expect((await (await vote(request({ commentId }))).json()).comment.upvotes).toBe(2);
    expect((await getTopCommentPreviews())[storyId].upvotes).toBe(2);
    expect((await getForumThreads())[0].lastAuthor).toBe("reader");
    const readerId = "member:" + id;
    expect((await bookmark(request({ storyId }))).ok).toBe(true);
    expect((await getSavedStories(readerId))[0].hasBookmarked).toBe(true);
    expect((await react(request({ storyId, reaction: "fire" }))).ok).toBe(true);
    expect((await getStories({ readerId, query: "POSTGRES" }))[0].myReactions).toEqual(["fire"]);
    const created = await poll(
      request({ action: "create", question: "Is this helpful?", options: ["yes", "no"] }),
    );
    const pollId = (await created.json()).poll.id;
    for (const optionIndex of [0, 1])
      expect((await poll(request({ pollId, optionIndex }))).ok).toBe(true);
    expect((await getPolls(readerId))[0]).toMatchObject({ totalVotes: 1, myVoteIndex: 1 });
    await saveWatchlist(readerId, ["Tech"], ["postgres"]);
    expect((await getWatchlist(readerId)).keywords).toEqual(["postgres"]);
    expect((await getLastSyncInfo()).totalComments).toBe(1);
    const key = await createKey(id, "Reader");
    expect(
      await authorizeAgent(
        new Request(origin, { headers: { authorization: "Bearer " + key!.secret } }),
      ),
    ).toBe(200);
    expect((await listKeys(id))[0].lastUsed).toBeTruthy();
  } finally {
    await pg.close();
    await pool.end();
  }
}, 20000);
