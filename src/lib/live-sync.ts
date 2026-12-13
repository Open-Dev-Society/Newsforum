import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { CATEGORY_STYLE } from "@/lib/constants";
import { extractDomain, isSafeHttpUrl, slugify } from "@/lib/utils";
import type { CoverVariant, RepoStats, StoryCategory } from "@/types";

const COVER_ROTATION: CoverVariant[] = [
  "neural-orb",
  "chip-prism",
  "market-pulse",
  "startup-arc",
  "terminal-wave",
  "orbit-net",
  "quantum-mesh",
  "signal-radar",
];

export function stripHtml(input: string): string {
  return input
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function classifyStoryCategory(title: string, tags: string[] = []): StoryCategory {
  const hay = `${title} ${tags.join(" ")}`.toLowerCase();
  if (
    /\b(ai|llm|gpt|claude|gemini|model|inference|neural|agent|transformer|openai|anthropic|gpu|cuda)\b/.test(
      hay
    )
  ) {
    return "AI";
  }
  if (
    /\b(stock|market|crypto|bitcoin|btc|eth|solana|fed|capex|ipo|valuation|treasury|yield|nvidia|earnings|sec)\b/.test(
      hay
    )
  ) {
    return "Markets";
  }
  if (
    /\b(startup|founder|yc|seed|series a|funding|vc|launch|acquisition|revenue|arr)\b/.test(
      hay
    )
  ) {
    return "Startups";
  }
  if (
    /\b(rust|zig|typescript|react|next\.js|python|linux|kernel|sqlite|postgres|compiler|git|docker|wasm|open source|cli|repo)\b/.test(
      hay
    )
  ) {
    return "Dev";
  }
  if (
    /\b(quantum|battery|fusion|space|rocket|orbit|physics|biotech|crispr|energy|solar)\b/.test(
      hay
    )
  ) {
    return "Science";
  }
  return "Tech";
}

function buildIntelligenceProfile(
  title: string,
  summary: string,
  sourceName: string,
  category: StoryCategory,
  repoStats: RepoStats,
  upvotes: number
): {
  bullets: string[];
  whyItMatters: string;
  bullCase: string;
  bearCase: string;
  signalScore: number;
} {
  const cleanSummary =
    summary || `${title} is gaining live velocity across ${category} teams.`;

  const statsLine = repoStats.stars
    ? `Live GitHub velocity: ${repoStats.stars.toLocaleString()} stars (${repoStats.language || "Multi-language"}).`
    : repoStats.hnScore
    ? `Ranked on Hacker News with ${repoStats.hnScore} points and ${repoStats.hnComments ?? 0} community replies.`
    : `Surfaced live via ${sourceName} in ${CATEGORY_STYLE[category].label}.`;

  const bullByCategory: Record<StoryCategory, string> = {
    AI: "Compresses inference cost or local latency enough to unlock workflows previously blocked by API pricing.",
    Tech: "Removes systemic hardware or platform bottlenecks across production infrastructure.",
    Markets: "Signals real capital allocation shifting ahead of mainstream consensus coverage.",
    Startups: "Demonstrates smaller, high-agency engineering teams out-shipping bloated incumbents.",
    Dev: "Zero-lock-in primitive that simplifies real stack complexity and cuts operational overhead.",
    Science: "Bridges lab benchmarks toward reproducible commercial manufacturing or compute density.",
  };

  const bearByCategory: Record<StoryCategory, string> = {
    AI: "Benchmark gains often narrow sharply on messy production data; watch eval methodology.",
    Tech: "Integration friction and backward-compatibility costs frequently delay enterprise migration.",
    Markets: "Momentum can outrun near-term cash-flow realization if macro liquidity tightens.",
    Startups: "Early viral distribution does not guarantee defensible retention once incumbents copy the UI.",
    Dev: "Early open-source hype can mask sharp operational edges or breaking API churn.",
    Science: "Pilot-line chemistry or physics breakthroughs routinely take years to hit commercial yield.",
  };

  const scoreBase = repoStats.stars
    ? Math.min(96, 72 + Math.floor(Math.log10(Math.max(10, repoStats.stars)) * 6))
    : Math.min(95, 70 + Math.floor(Math.log10(Math.max(10, upvotes)) * 8));

  return {
    bullets: [
      cleanSummary.slice(0, 155) + (cleanSummary.length > 155 ? "..." : ""),
      statsLine,
      bullByCategory[category],
    ],
    whyItMatters: statsLine,
    bullCase: bullByCategory[category],
    bearCase: bearByCategory[category],
    signalScore: Math.max(68, Math.min(96, scoreBase)),
  };
}

export interface NormalizedLiveStory {
  title: string;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  author: string;
  category: StoryCategory;
  upvotes: number;
  repoStats: RepoStats;
  publishedAt: string;
}

export async function fetchHackerNewsStories(
  fetchFn: typeof fetch = fetch,
  limit = 8
): Promise<NormalizedLiveStory[]> {
  const idsRes = await fetchFn(
    "https://hacker-news.firebaseio.com/v0/topstories.json",
    { signal: AbortSignal.timeout(5000), cache: "no-store" }
  );
  if (!idsRes.ok) throw new Error(`HN status ${idsRes.status}`);
  const ids = (await idsRes.json()) as number[];
  const topIds = ids.slice(0, Math.min(limit * 2, 20));

  const items = await Promise.all(
    topIds.map(async (id) => {
      try {
        const res = await fetchFn(
          `https://hacker-news.firebaseio.com/v0/item/${id}.json`,
          { signal: AbortSignal.timeout(4000), cache: "no-store" }
        );
        if (!res.ok) return null;
        return (await res.json()) as {
          id: number;
          type?: string;
          title?: string;
          url?: string;
          by?: string;
          score?: number;
          descendants?: number;
          time?: number;
          text?: string;
        };
      } catch {
        return null;
      }
    })
  );

  const out: NormalizedLiveStory[] = [];
  for (const item of items) {
    if (!item || item.type !== "story" || !item.title) continue;
    const url = item.url || `https://news.ycombinator.com/item?id=${item.id}`;
    if (!isSafeHttpUrl(url)) continue;

    const cleanTitle = stripHtml(item.title);
    const cleanText = item.text ? stripHtml(item.text).slice(0, 220) : "";
    const hnScore = Number(item.score ?? 40);
    const hnComments = Number(item.descendants ?? 0);

    out.push({
      title: cleanTitle,
      summary:
        cleanText ||
        `Ranked among top engineering discussions on Hacker News (${hnScore} pts, ${hnComments} replies).`,
      sourceName: "Hacker News",
      sourceUrl: url,
      author: item.by || "HN Builder",
      category: classifyStoryCategory(cleanTitle),
      upvotes: Math.max(12, hnScore),
      repoStats: {
        hnScore,
        hnComments,
      },
      publishedAt: item.time
        ? new Date(item.time * 1000).toISOString()
        : new Date().toISOString(),
    });
    if (out.length >= limit) break;
  }
  return out;
}

export async function fetchGitHubTrendingRepos(
  fetchFn: typeof fetch = fetch,
  limit = 5
): Promise<NormalizedLiveStory[]> {
  const since = new Date(Date.now() - 10 * 86_400_000).toISOString().slice(0, 10);
  const url = `https://api.github.com/search/repositories?q=stars:>80+pushed:>${since}&sort=stars&order=desc&per_page=${limit}`;

  const res = await fetchFn(url, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "OpenForum-Pulse/1.0",
    },
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`GitHub status ${res.status}`);

  const data = (await res.json()) as {
    items?: Array<{
      full_name?: string;
      description?: string | null;
      html_url?: string;
      stargazers_count?: number;
      forks_count?: number;
      language?: string | null;
      topics?: string[];
      owner?: { login?: string };
      pushed_at?: string;
    }>;
  };

  const out: NormalizedLiveStory[] = [];
  for (const repo of data.items ?? []) {
    if (!repo.full_name || !repo.html_url || !isSafeHttpUrl(repo.html_url)) continue;
    const descText = stripHtml(repo.description || "");
    const title = `${repo.full_name}: ${
      descText
        ? descText.slice(0, 88) + (descText.length > 88 ? "..." : "")
        : "Breakout open-source repository"
    }`;
    const stars = Number(repo.stargazers_count ?? 100);
    const forks = Number(repo.forks_count ?? 10);
    const language = repo.language || "Open Source";

    out.push({
      title,
      summary:
        descText ||
        `${repo.full_name} is surging on GitHub with ${stars.toLocaleString()} stars in ${language}.`,
      sourceName: "GitHub Trending",
      sourceUrl: repo.html_url,
      author: repo.owner?.login || "Open Source",
      category: classifyStoryCategory(title, [language, ...(repo.topics ?? [])]),
      upvotes: Math.max(25, Math.min(950, Math.round(stars / 25))),
      repoStats: {
        stars,
        forks,
        language,
      },
      publishedAt: repo.pushed_at || new Date().toISOString(),
    });
  }
  return out.slice(0, limit);
}

export async function fetchDevToStories(
  fetchFn: typeof fetch = fetch,
  limit = 5
): Promise<NormalizedLiveStory[]> {
  const res = await fetchFn(`https://dev.to/api/articles?top=1&per_page=${limit}`, {
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Dev.to status ${res.status}`);
  const rows = (await res.json()) as Array<{
    title?: string;
    description?: string;
    url?: string;
    published_at?: string;
    tag_list?: string[];
    user?: { name?: string };
    public_reactions_count?: number;
  }>;

  const out: NormalizedLiveStory[] = [];
  for (const row of rows) {
    if (!row.title || !row.url || !isSafeHttpUrl(row.url)) continue;
    const title = stripHtml(row.title);
    const desc = stripHtml(row.description || "");
    const reactions = Number(row.public_reactions_count ?? 25);
    out.push({
      title,
      summary: desc || `Popular engineering breakdown from ${row.user?.name || "DEV"}.`,
      sourceName: "DEV Community",
      sourceUrl: row.url,
      author: row.user?.name || "Developer",
      category: classifyStoryCategory(title, row.tag_list ?? []),
      upvotes: Math.max(15, reactions),
      repoStats: {
        devReactions: reactions,
      },
      publishedAt: row.published_at || new Date().toISOString(),
    });
  }
  return out;
}

export async function syncLiveMarkets(
  fetchFn: typeof fetch = fetch
): Promise<{ updated: number; error?: string }> {
  try {
    const res = await fetchFn(
      "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=usd&include_24hr_change=true",
      { signal: AbortSignal.timeout(5000), cache: "no-store" }
    );
    if (!res.ok) throw new Error(`CoinGecko status ${res.status}`);
    const data = (await res.json()) as Record<
      string,
      { usd?: number; usd_24h_change?: number }
    >;

    const mapping: Array<{ id: string; symbol: string }> = [
      { id: "bitcoin", symbol: "BTC" },
      { id: "ethereum", symbol: "ETH" },
      { id: "solana", symbol: "SOL" },
    ];

    const { db } = getDb();
    const now = new Date().toISOString();
    let updated = 0;

    for (const m of mapping) {
      const quote = data[m.id];
      if (!quote || typeof quote.usd !== "number") continue;
      const price = Number(quote.usd.toFixed(2));
      const changePct = Number((quote.usd_24h_change ?? 0).toFixed(2));

      const existing = db
        .select()
        .from(schema.marketSnapshots)
        .where(eq(schema.marketSnapshots.symbol, m.symbol))
        .get();

      if (existing) {
        let spark: number[] = [];
        try {
          spark = JSON.parse(existing.sparklineJson);
        } catch {
          spark = [];
        }
        const prevLast = spark[spark.length - 1] ?? price;
        const needsRebase =
          !existing.isLive && prevLast > 0 && Math.abs(price - prevLast) / price > 0.15;
        let nextSpark: number[];
        if (needsRebase) {
          const baseStart = price / (1 + changePct / 100);
          nextSpark = Array.from({ length: 7 }, (_, idx) => {
            const t = idx / 6;
            const wave = Math.sin(idx * 1.4) * Math.abs(price - baseStart) * 0.12;
            return Number(
              (baseStart + (price - baseStart) * t + (idx === 6 ? 0 : wave)).toFixed(2)
            );
          });
        } else {
          nextSpark = [...spark.slice(-6), price];
        }
        db.update(schema.marketSnapshots)
          .set({
            price,
            changePct,
            sparklineJson: JSON.stringify(nextSpark),
            isLive: true,
            updatedAt: now,
          })
          .where(eq(schema.marketSnapshots.id, existing.id))
          .run();
        updated += 1;
      }
    }
    return { updated };
  } catch (err: unknown) {
    return {
      updated: 0,
      error: err instanceof Error ? err.message : "Market sync unavailable",
    };
  }
}

export async function syncLiveEverything(
  fetchFn: typeof fetch = fetch
): Promise<{
  insertedStories: number;
  updatedMarkets: number;
  sources: Array<{ source: string; count: number; status: string; message: string }>;
}> {
  const { db } = getDb();
  const now = new Date().toISOString();
  const sources: Array<{ source: string; count: number; status: string; message: string }> = [];
  const incoming: NormalizedLiveStory[] = [];

  try {
    const hn = await fetchHackerNewsStories(fetchFn, 8);
    incoming.push(...hn);
    sources.push({
      source: "hn",
      count: hn.length,
      status: "ok",
      message: `Fetched ${hn.length} live stories from Hacker News`,
    });
  } catch (err: unknown) {
    sources.push({
      source: "hn",
      count: 0,
      status: "fallback",
      message: err instanceof Error ? err.message : "HN fetch skipped",
    });
  }

  try {
    const gh = await fetchGitHubTrendingRepos(fetchFn, 5);
    incoming.push(...gh);
    sources.push({
      source: "github",
      count: gh.length,
      status: "ok",
      message: `Fetched ${gh.length} breakout repos from GitHub`,
    });
  } catch (err: unknown) {
    sources.push({
      source: "github",
      count: 0,
      status: "fallback",
      message: err instanceof Error ? err.message : "GitHub fetch skipped",
    });
  }

  try {
    const devto = await fetchDevToStories(fetchFn, 5);
    incoming.push(...devto);
    sources.push({
      source: "devto",
      count: devto.length,
      status: "ok",
      message: `Fetched ${devto.length} live articles from DEV Community`,
    });
  } catch (err: unknown) {
    sources.push({
      source: "devto",
      count: 0,
      status: "fallback",
      message: err instanceof Error ? err.message : "Dev.to fetch skipped",
    });
  }

  const existingUrls = new Set(
    db
      .select({ sourceUrl: schema.stories.sourceUrl })
      .from(schema.stories)
      .all()
      .map((r) => r.sourceUrl)
  );
  const existingSlugs = new Set(
    db
      .select({ slug: schema.stories.slug })
      .from(schema.stories)
      .all()
      .map((r) => r.slug)
  );

  let insertedStories = 0;
  for (let i = 0; i < incoming.length; i++) {
    const item = incoming[i];
    if (existingUrls.has(item.sourceUrl)) continue;
    existingUrls.add(item.sourceUrl);

    let slug = slugify(item.title).slice(0, 64) || `story-${Date.now()}-${i}`;
    if (existingSlugs.has(slug)) {
      slug = `${slug}-${Date.now().toString().slice(-4)}-${i}`;
    }
    existingSlugs.add(slug);

    const catStyle = CATEGORY_STYLE[item.category];
    const coverVariant =
      i % 2 === 0 ? catStyle.cover : COVER_ROTATION[i % COVER_ROTATION.length];

    const intel = buildIntelligenceProfile(
      item.title,
      item.summary,
      item.sourceName,
      item.category,
      item.repoStats,
      item.upvotes
    );

    const bullishBase = Math.max(8, Math.floor(item.upvotes * 0.28));
    const skepticBase = Math.max(3, Math.floor(bullishBase * 0.34));

    db.insert(schema.stories)
      .values({
        slug,
        title: item.title,
        summary: item.summary,
        crispyTakeJson: JSON.stringify(intel.bullets),
        whyItMatters: intel.whyItMatters,
        bullCase: intel.bullCase,
        bearCase: intel.bearCase,
        signalScore: intel.signalScore,
        body: `${item.summary}\n\nBull Case: ${intel.bullCase}\n\nBear Case: ${intel.bearCase}\n\nSource: ${item.sourceName} (${item.sourceUrl})`,
        category: item.category,
        sourceName: item.sourceName,
        sourceUrl: item.sourceUrl,
        domain: extractDomain(item.sourceUrl),
        author: item.author,
        readMinutes: 2,
        coverVariant,
        isFeatured: false,
        isBreaking: true,
        upvotes: item.upvotes,
        fireCount: Math.max(4, Math.floor(item.upvotes * 0.2)),
        mindblownCount: Math.max(2, Math.floor(item.upvotes * 0.1)),
        bullishCount: bullishBase,
        skepticCount: skepticBase,
        commentCount: 0,
        repoStatsJson: JSON.stringify(item.repoStats),
        publishedAt: item.publishedAt,
        createdAt: now,
      })
      .run();

    insertedStories += 1;
  }

  const mkt = await syncLiveMarkets(fetchFn);
  sources.push({
    source: "coingecko",
    count: mkt.updated,
    status: mkt.error ? "fallback" : "ok",
    message: mkt.error || `Updated ${mkt.updated} live crypto tickers`,
  });

  db.insert(schema.syncRuns)
    .values({
      source: "live-sync",
      insertedCount: insertedStories,
      status: insertedStories > 0 || mkt.updated > 0 ? "ok" : "cached",
      message: sources.map((s) => `${s.source}:${s.count}`).join(" | "),
      createdAt: now,
    })
    .run();

  return {
    insertedStories,
    updatedMarkets: mkt.updated,
    sources,
  };
}
