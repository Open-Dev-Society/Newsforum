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
import { classifyStoryCategory, extractOgImageFromHtml, syncLiveEverything } from "@/lib/live-sync";
import { extractReadableFromHtml } from "@/lib/article-reader";

describe("Open Forum Database & Live Ingestion", () => {
  beforeEach(() => {
    process.env.DATABASE_PATH = ":memory:";
    resetDbForTests();
  });

  it("seeds structured intelligence stories, markets, polls, comments, and watchlists", async () => {
    const stories = await getStories();
    expect(stories.length).toBe(8);
    expect(stories[0].crispyTake.length).toBeGreaterThanOrEqual(2);
    expect(stories[0].bullCase.length).toBeGreaterThan(15);
    expect(stories[0].bearCase.length).toBeGreaterThan(15);
    expect(stories[0].signalScore).toBeGreaterThanOrEqual(70);

    const markets = await getMarketSnapshots();
    expect(markets.length).toBe(6);

    const polls = await getPolls();
    expect(polls.length).toBe(2);

    const comments = await getStoryComments(stories[0].id);
    expect(comments.length).toBeGreaterThanOrEqual(2);
    expect(comments[0].replies.length).toBeGreaterThanOrEqual(1);
    expect(["Builder", "Skeptic", "Analyst", "Member"]).toContain(comments[0].stance);

    const saved = await saveWatchlist("reader-test-1", ["AI", "Dev"], ["SQLite", "CUDA"]);
    expect(saved.topics).toEqual(["AI", "Dev"]);
    const loaded = await getWatchlist("reader-test-1");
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
          }),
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
          }),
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
          ]),
        );
      }
      if (url.includes("coingecko.com")) {
        return new Response(
          JSON.stringify({
            bitcoin: { usd: 98500, usd_24h_change: 3.75 },
            ethereum: { usd: 3820, usd_24h_change: 4.12 },
            solana: { usd: 238.5, usd_24h_change: 5.5 },
          }),
        );
      }
      return new Response("{}", { status: 404 });
    };

    const first = await syncLiveEverything(mockFetch);
    expect(first.insertedStories).toBe(3);
    expect(first.updatedMarkets).toBe(3);

    const ghStory = (await getStories()).find((s) => s.sourceName === "GitHub Trending");
    expect(ghStory?.repoStats.stars).toBe(2400);
    expect(ghStory?.repoStats.language).toBe("Rust");
    expect(ghStory?.signalScore).toBeGreaterThanOrEqual(80);

    const second = await syncLiveEverything(mockFetch);
    expect(second.insertedStories).toBe(0);

    const { db } = getDb();
    expect(db).toBeDefined();
    const markets = await getMarketSnapshots();
    const btc = markets.find((m) => m.symbol === "BTC");
    expect(btc?.price).toBe(98500);
    expect(btc?.isLive).toBe(true);
  });

  it("ingests Lobsters, Hugging Face Papers, Spaceflight News, and Yahoo Finance equities", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("lobste.rs/hottest.json")) {
        return new Response(
          JSON.stringify([
            {
              short_id: "abc123",
              title: "Writing a Zero-Copy Ring Buffer in Zig",
              url: "https://example.org/zig-ring",
              score: 42,
              comment_count: 11,
              submitter_user: "systemsdev",
              tags: ["zig", "systems"],
              created_at: "2026-12-14T10:00:00Z",
            },
          ]),
        );
      }
      if (url.includes("huggingface.co/api/daily_papers")) {
        return new Response(
          JSON.stringify([
            {
              numComments: 5,
              thumbnail:
                "https://cdn-thumbnails.huggingface.co/social-thumbnails/papers/2612.99999.png",
              paper: {
                id: "2612.99999",
                title: "Sparse Speculative Decoding at 120 Tokens/Sec",
                ai_summary: "Introduces sparse draft trees for faster on-device LLM decoding.",
                ai_keywords: ["speculative decoding", "llm", "inference"],
                upvotes: 36,
                authors: [{ name: "Ada Researcher" }, { name: "Bob Coauthor" }],
              },
            },
          ]),
        );
      }
      if (url.includes("spaceflightnewsapi.net/v4/articles")) {
        return new Response(
          JSON.stringify({
            results: [
              {
                title: "Orbital Laser Relay Completes First Cross-Link Test",
                url: "https://example.org/orbital-laser",
                image_url: "https://cdn.example.org/laser-sat.jpg",
                news_site: "SpaceNews",
                summary: "Optical inter-satellite link achieves 100 Gbps over 2,000 km.",
                published_at: "2026-12-14T11:00:00Z",
                authors: [{ name: "Jane Orbit" }],
              },
            ],
          }),
        );
      }
      if (url.includes("finance.yahoo.com/v8/finance/chart/NVDA")) {
        return new Response(
          JSON.stringify({
            chart: {
              result: [
                {
                  meta: { regularMarketPrice: 149.25, regularMarketChangePercent: 2.4 },
                  indicators: { quote: [{ close: [142.1, 144.8, 146.0, 149.25] }] },
                },
              ],
            },
          }),
        );
      }
      return new Response("{}", { status: 404 });
    };

    const res = await syncLiveEverything(mockFetch);
    expect(res.insertedStories).toBe(3);
    expect(res.updatedMarkets).toBe(1);

    const stories = await getStories({ limit: 50 });
    const lobsters = stories.find((s) => s.sourceName === "Lobsters");
    const hf = stories.find((s) => s.sourceName === "Hugging Face Papers");
    const space = stories.find((s) => s.sourceName === "Spaceflight News");

    expect(lobsters?.repoStats.lobstersScore).toBe(42);
    expect(hf?.repoStats.paperId).toBe("2612.99999");
    expect(hf?.imageUrl).toBe(
      "https://cdn-thumbnails.huggingface.co/social-thumbnails/papers/2612.99999.png",
    );
    expect(hf?.category).toBe("AI");
    expect(space?.category).toBe("Science");
    expect(space?.imageUrl).toBe("https://cdn.example.org/laser-sat.jpg");

    expect(
      extractOgImageFromHtml(
        '<meta property="og:image" content="/assets/hero.jpg">',
        "https://news.example.com/post",
      ),
    ).toBe("https://news.example.com/assets/hero.jpg");

    const nvda = (await getMarketSnapshots()).find((m) => m.symbol === "NVDA");
    expect(nvda?.price).toBe(149.25);
    expect(nvda?.isLive).toBe(true);
    expect(nvda?.sparkline.length).toBe(4);

    const parsed = extractReadableFromHtml(`
      <html>
        <head>
          <meta name="author" content="Ada Lovelace" />
          <meta property="og:site_name" content="Systems Journal" />
        </head>
        <body>
          <nav><p>Subscribe to our newsletter for updates every morning!</p></nav>
          <article>
            <h2>Architecture Overview</h2>
            <p>Modern quantized inference kernels achieve high bandwidth utilization by fusing dequantization directly inside register tiles.</p>
            <p>Benchmarks across M4 and desktop GPUs demonstrate consistent speedups over naive fp16 memory-bound baselines.</p>
          </article>
        </body>
      </html>
    `);
    expect(parsed.author).toBe("Ada Lovelace");
    expect(parsed.siteName).toBe("Systems Journal");
    expect(parsed.headings).toEqual(["Architecture Overview"]);
    expect(parsed.paragraphs.length).toBe(2);
  });
});
