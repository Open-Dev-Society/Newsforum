import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { getDb, resetDbForTests } from "@/db";
import * as supabase from "@/lib/supabase/server";
import { POST as post } from "@/app/api/stories/route";
import { POST as comment, PATCH as vote } from "@/app/api/comments/route";
import { POST as react } from "@/app/api/reactions/route";
import { POST as bookmark } from "@/app/api/bookmarks/route";
import { POST as watch } from "@/app/api/watchlist/route";
import { POST as poll } from "@/app/api/polls/route";
import { POST as issueKey, DELETE as revoke } from "@/app/api/agent-keys/route";
import { GET as read } from "@/app/api/v1/[resource]/route";
import { GET as schema } from "@/app/openapi.json/route";
import { POST as localSignIn } from "@/app/api/auth/local/route";
import { listKeys, authorizeAgent, createKey } from "@/lib/agent-keys";
import { maxKeys, rateLimit, resources } from "@/lib/agent-api";

function request(data: object = {}, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(data),
  });
}
function login(id: string) {
  vi.spyOn(supabase, "getAuthenticatedUser").mockResolvedValue({
    id,
    user_metadata: { preferred_username: id },
    app_metadata: {},
    aud: "authenticated",
    created_at: new Date().toISOString(),
  });
}
function agent(secret: string, resource = "feed", limit = 1) {
  return read(
    new Request("http://localhost/api/v1/" + resource + "?limit=" + limit, {
      headers: { authorization: "Bearer " + secret },
    }),
    { params: Promise.resolve({ resource }) },
  );
}
describe("Members and personal keys", () => {
  beforeEach(() => {
    vi.stubEnv("DATABASE_PATH", ":memory:");
    resetDbForTests();
    login("member_one");
  });
  afterEach(() => {
    resetDbForTests();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("rejects all anonymous community writes even with an agent credential", async () => {
    const secret = (await createKey("member_one", "Newsletter"))!.secret;
    vi.mocked(supabase.getAuthenticatedUser).mockResolvedValue(null);
    for (const action of [post, comment, vote, poll, react, bookmark, watch, issueKey, revoke]) {
      expect(
        (await action(request({ authorName: "fake" }, { authorization: "Bearer " + secret })))
          .status,
      ).toBe(401);
    }
    expect((await localSignIn(request())).status).toBe(404);
  });
  it("rejects cross-site writes and ignores supplied publication identities", async () => {
    expect(
      (await issueKey(request({ name: "bad" }, { origin: "https://other.example" }))).status,
    ).toBe(403);
    const res = await post(
      request({
        title: "An interesting question",
        summary: "Which tools do you use?",
        author: "Someone else",
        sourceName: "Hacker News",
      }),
    );
    expect((await res.json()).story).toMatchObject({
      author: "member_one",
      sourceName: "Community",
    });
    const { sqlite } = getDb();
    const row = sqlite.prepare("SELECT id, upvotes FROM comments LIMIT 1").get() as {
      id: number;
      upvotes: number;
    };
    for (let i = 0; i < 2; i++)
      expect((await (await vote(request({ commentId: row.id }))).json()).comment.upvotes).toBe(
        row.upvotes + 1,
      );
  });
  it("issues a secret once and restricts key management to the owner", async () => {
    const created = await issueKey(request({ name: "Morning brief" }));
    expect(created.status).toBe(201);
    const { key, secret } = await created.json();
    expect(JSON.stringify(getDb().sqlite.prepare("SELECT * FROM agent_keys").all())).not.toContain(
      secret,
    );
    expect(await listKeys("member_one")).toEqual([key]);
    expect(await listKeys("member_two")).toEqual([]);
    login("member_two");
    expect((await revoke(request({ id: key.id }))).status).toBe(404);
    const spec = await schema().json();
    for (const resource of Object.keys(resources)) {
      expect(spec.paths["/api/v1/" + resource].get).toBeDefined();
      const result = await agent(secret, resource);
      expect(result.status).toBe(200);
      const data = await result.json();
      expect(data.items).toHaveLength(1);
      expect(data.items[0].url).toMatch(/^https?:\/\//);
      expect(data.items[0]).not.toHaveProperty("memberId");
    }
    expect((await agent(secret, "feed", 21)).status).toBe(400);
    expect((await agent(secret, "subscribers")).status).toBe(404);
    login("member_one");
    expect((await revoke(request({ id: key.id }))).status).toBe(204);
    expect((await agent(secret)).status).toBe(401);
  });
  it("limits each key independently and resets the allowance each minute", async () => {
    vi.useFakeTimers();
    const keys = await Promise.all(
      Array.from({ length: maxKeys }, async (_, i) => (await createKey("member_one", String(i)))!),
    );
    expect(await createKey("member_one", "extra")).toBeNull();
    const use = async (n: number) =>
      await authorizeAgent(request({}, { authorization: "Bearer " + keys[n].secret }));
    for (let i = 0; i < rateLimit; i++) expect(await use(0)).toBe(200);
    expect(await use(0)).toBe(429);
    expect(await use(1)).toBe(200);
    vi.advanceTimersByTime(60000);
    expect(await use(0)).toBe(200);
  });
});
