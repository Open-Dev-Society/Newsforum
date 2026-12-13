import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDbForTests } from "@/db";
import {
  getMarketSnapshots,
  getPolls,
  getStories,
  getStoryComments,
  getWatchlist,
  saveWatchlist,
} from "@/db/queries";
import { classifyStoryCategory, syncLiveEverything } from "@/lib/live-sync";

describe("Open Forum Database & Live Ingestion", () => {
  beforeEach(() => {
    process.env.DATABASE_PATH = ":memory:";
    resetDbForTests();
  });

  it("seeds structured intelligence stories, markets, polls, comments, and watchlists", () => {
    const stories = getStories();
    expect(stories.length).toBe(8);
    expect(stories[0].crispyTake.length).toBeGreaterThanOrEqual(2);
    expect(stories[0].bullCase.length).toBeGreaterThan(15);
    expect(stories[0].bearCase.length).toBeGreaterThan(15);
    expect(stories[0].signalScore).toBeGreaterThanOrEqual(70);

    const markets = getMarketSnapshots();
    expect(markets.length).toBe(6);

    const polls = getPolls();
    expect(polls.length).toBe(2);

    const comments = getStoryComments(stories[0].id);
    expect(comments.length).toBeGreaterThanOrEqual(2);
    expect(comments[0].replies.length).toBeGreaterThanOrEqual(1);
    expect(["Builder", "Skeptic", "Analyst", "Member"]).toContain(comments[0].stance);

    const saved = saveWatchlist("reader-test-1", ["AI", "Dev"], ["SQLite", "CUDA"]);
    expect(saved.topics).toEqual(["AI", "Dev"]);
    const loaded = getWatchlist("reader-test-1");
    expect(loaded.keywords).toEqual(["SQLite", "CUDA"]);
  });

  it("classifies incoming tech headlines cleanly", () => {
    expect(classifyStoryCategory("New open-weight LLM inference engine in CUDA")).toBe("AI");
    expect(classifyStoryCategory("Bitcoin rallies as tech CapEx climbs")).toBe("Markets");
    expect(classifyStoryCategory("SQLite WASM benchmark in Rust")).toBe("Dev");
  });

  it("ingests HN, GitHub Trending, DEV, and CoinGecko with deduplication", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("topstories.json")) {
        return new Response(JSON.stringify([99001]));
      }
      if (url.includes("/item/99001.json")) {
        return new Response(
          JSON.stringify({
            id: 99001,
            type: "story",
            title: "Open-Source GPU Kernel Compiler Beats Vendor Baseline",
            url: "https://example.org/gpu-compiler",
            by: "alice",
            score: 310,
            descendants: 84,
            time: 1733300000,
          })
        );
      }
      if (url.includes("api.github.com/search/repositories")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                full_name: "acme/fast-kv",
                description: "Sub-millisecond quantized KV cache engine for edge inference.",
                html_url: "https://github.com/acme/fast-kv",
                stargazers_count: 2400,
                forks_count: 190,
                language: "Rust",
                topics: ["ai", "inference"],
                owner: { login: "acme" },
                pushed_at: "2026-12-04T12:00:00Z",
              },
            ],
          })
        );
      }
      if (url.includes("dev.to/api/articles")) {
        return new Response(
          JSON.stringify([
            {
              title: "How Rust Async Streams Stay Zero-Allocation",
              description: "Practical guide to zero-copy futures.",
              url: "https://dev.to/example/rust-streams",
              tag_list: ["rust", "systems"],
              user: { name: "Bob" },
              public_reactions_count: 145,
            },
          ])
        );
      }
      if (url.includes("coingecko.com")) {
        return new Response(
          JSON.stringify({
            bitcoin: { usd: 98500, usd_24h_change: 3.75 },
            ethereum: { usd: 3820, usd_24h_change: 4.12 },
            solana: { usd: 238.5, usd_24h_change: 5.5 },
          })
        );
      }
      return new Response("{}", { status: 404 });
    };

    const first = await syncLiveEverything(mockFetch);
    expect(first.insertedStories).toBe(3);
    expect(first.updatedMarkets).toBe(3);

    const ghStory = getStories().find((s) => s.sourceName === "GitHub Trending");
    expect(ghStory?.repoStats.stars).toBe(2400);
    expect(ghStory?.repoStats.language).toBe("Rust");
    expect(ghStory?.signalScore).toBeGreaterThanOrEqual(80);

    const second = await syncLiveEverything(mockFetch);
    expect(second.insertedStories).toBe(0);

    const { db } = getDb();
    expect(db).toBeDefined();
    const markets = getMarketSnapshots();
    const btc = markets.find((m) => m.symbol === "BTC");
    expect(btc?.price).toBe(98500);
    expect(btc?.isLive).toBe(true);
  });
});
