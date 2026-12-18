import * as auth from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb, resetDbForTests } from "@/db";
import { openStockAssetUrl } from "@/lib/openstock";
import { POST as createStory } from "@/app/api/stories/route";
import { POST as comment } from "@/app/api/comments/route";
import { getFeedHeadlines, getForumThreads } from "@/db/queries";
import { GET as sync } from "@/app/api/sync/route";
import { sponsorInquiries, subscribers, stories } from "@/db/schema";
import { POST as sponsor } from "@/app/api/sponsor/route";
import { POST as subscribe } from "@/app/api/subscribe/route";
import { GET as search } from "@/app/api/search/route";
import { posts } from "@/lib/publication";

const request = (fields: Record<string, string>) =>
  new Request("http://localhost", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });

describe("Open Dev Society publication", () => {
  const original = process.env.DATABASE_PATH;
  beforeEach(() => {
    resetDbForTests();
    process.env.DATABASE_PATH = ":memory:";
  });
  afterEach(() => {
    vi.restoreAllMocks();
    resetDbForTests();
    if (original === undefined) delete process.env.DATABASE_PATH;
    else process.env.DATABASE_PATH = original;
  });

  it("lists a link-free question immediately and moves it out of unanswered on reply", async () => {
    vi.spyOn(auth, "getAuthenticatedUser").mockResolvedValue({
      id: "sam-id",
      app_metadata: {},
      aud: "authenticated",
      created_at: new Date().toISOString(),
      user_metadata: { preferred_username: "Sam" },
    } as User);
    const post = {
      title: "How do you choose an index?",
      summary: "My SQLite query is slow. Which plan should I check?",
      sourceName: "Community",
      sourceUrl: "",
    };
    expect((await createStory(request({ ...post, sourceUrl: "invalid" }))).status).toBe(400);
    const res = await createStory(request(post));
    expect(res.status).toBe(201);
    const { story } = await res.json();
    expect(story.sourceUrl).toBe("/story/" + story.slug);
    expect(await getForumThreads(true)).toContainEqual(
      expect.objectContaining({ slug: story.slug, count: 0 }),
    );
    const reply = await comment(
      request({ storyId: String(story.id), authorName: "Fake", body: "Try EXPLAIN QUERY PLAN." }),
    );
    expect(reply.ok).toBe(true);
    expect((await getForumThreads(true)).some((t) => t.slug === story.slug)).toBe(false);
    expect(await getForumThreads()).toContainEqual(
      expect.objectContaining({ slug: story.slug, count: 1, lastAuthor: "Sam" }),
    );
  });

  it("records the signup surface without replacing the original source", async () => {
    for (const source of ["forum", "feed", "story"]) {
      const email = source + "@example.org";
      await subscribe(request({ email, source }));
      await subscribe(request({ email, source: "website" }));
    }
    expect(
      getDb()
        .db.select()
        .from(subscribers)
        .all()
        .map((s) => s.source)
        .sort(),
    ).toEqual(["feed", "forum", "story"]);
  });

  it("routes quotes to the public OpenStock destination", () => {
    for (const symbol of ["BTC", "ETH", "SOL"]) {
      expect(openStockAssetUrl({ symbol, kind: "crypto" })).toBe(
        "https://openstock.opendevsociety.org/",
      );
    }
    for (const symbol of ["AAPL", "MSFT", "NVDA"]) {
      expect(openStockAssetUrl({ symbol, kind: "tech" })).toBe(
        "https://openstock.opendevsociety.org/s/" + symbol,
      );
    }
  });

  it("keeps forum posts out of the three-source news preview", async () => {
    const { db } = getDb();
    const sources = [
      "Lobsters",
      "Hacker News",
      "Hacker News",
      "GitHub Trending",
      "Market",
      "Community",
    ];
    sources.forEach((sourceName, i) => {
      const date = new Date(Date.UTC(2099, 0, i + 1)).toISOString();
      db.insert(stories)
        .values({
          slug: "preview-" + i,
          title: "Test " + i,
          summary: "Private to full feed",
          category: sourceName === "Market" ? "Markets" : "Dev",
          sourceName,
          sourceUrl: "https://example.org/" + i,
          domain: "example.org",
          publishedAt: date,
          createdAt: date,
        })
        .run();
    });
    const res = await sync(new Request("http://localhost/api/sync?preview=1"));
    const headlines = await getFeedHeadlines();
    expect(await res.json()).toEqual({ headlines });
    expect(headlines.map((h) => h.slug)).toEqual(["preview-3", "preview-2", "preview-0"]);
    expect(Object.keys(headlines[0]).sort()).toEqual([
      "publishedAt",
      "slug",
      "sourceName",
      "title",
    ]);
  });

  it("collects a signup once and rejects invalid addresses", async () => {
    expect((await subscribe(request({ email: "no-at-sign" }))).status).toBe(400);
    for (const email of [" Reader@example.org ", "reader@example.org"]) {
      expect((await subscribe(request({ email }))).status).toBe(200);
    }
    expect(getDb().db.select().from(subscribers).all()).toMatchObject([
      { email: "reader@example.org" },
    ]);
  });

  it("stores a valid campaign brief without adding the sponsor to the list", async () => {
    const brief = {
      company: "Example",
      email: "sponsor@example.org",
      brief: "Introduce a new open-source library.",
    };
    for (const fields of [
      { company: " " },
      { email: "not-an-email" },
      { brief: "x" },
      { brief: "a".repeat(2001) },
    ]) {
      expect((await sponsor(request({ ...brief, ...fields }))).status).toBe(400);
    }
    const response = await sponsor(request(brief));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ success: true });
    const { db } = getDb();
    expect(db.select().from(sponsorInquiries).all()).toMatchObject([brief]);
    expect(db.select().from(subscribers).all()).toHaveLength(0);
  });

  it("routes blog search results separately from imported stories", async () => {
    const response = await search(
      new Request("http://localhost/api/search?q=Open%20Dev%20Society"),
    );
    const { items } = await response.json();
    expect(
      items
        .filter((item: { isPost?: boolean }) => item.isPost)
        .map((item: { slug: string }) => item.slug),
    ).toEqual(posts.map((p) => p.slug));
    expect(new Set(posts.map((p) => p.slug)).size).toBe(posts.length);
  });
});
