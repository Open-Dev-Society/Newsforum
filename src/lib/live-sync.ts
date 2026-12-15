import { desc, eq, like } from "drizzle-orm";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { getStoryBySlug } from "@/db/queries";
import { CATEGORY_STYLE } from "@/lib/constants";
import { extractDomain, isSafeHttpUrl, slugify } from "@/lib/utils";
import type { CoverVariant, RepoStats, StoryCategory, StoryRecord } from "@/types";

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
    : repoStats.lobstersScore
    ? `Discussed on Lobsters with ${repoStats.lobstersScore} points and ${repoStats.lobstersComments ?? 0} replies.`
    : repoStats.paperId
    ? `Indexed on Hugging Face Daily Papers (arXiv:${repoStats.paperId})${repoStats.hfUpvotes ? ` with ${repoStats.hfUpvotes} upvotes` : ""}.`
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
  bullets?: string[];
  bodyText?: string;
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

export function extractOgImageFromHtml(html: string, baseUrl: string): string | undefined {
  const metaRegex = /<meta\s+[^>]*>/gi;
  const candidates: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = metaRegex.exec(html)) !== null) {
    const tag = match[0];
    const propMatch = tag.match(/(?:property|name)=["']([^"']+)["']/i);
    if (!propMatch) continue;
    const prop = propMatch[1].toLowerCase();
    if (
      prop !== "og:image" &&
      prop !== "og:image:secure_url" &&
      prop !== "twitter:image" &&
      prop !== "twitter:image:src"
    ) {
      continue;
    }
    const contentMatch = tag.match(/content=["']([^"']+)["']/i);
    if (contentMatch?.[1]) {
      const decoded = contentMatch[1]
        .trim()
        .replace(/&amp;|&#38;|&#x26;/gi, "&");
      candidates.push(decoded);
    }
  }

  for (const raw of candidates) {
    try {
      const resolved = new URL(raw, baseUrl).toString();
      if (!isSafeHttpUrl(resolved)) continue;
      if (/\.(svg|ico)(\?|$)/i.test(resolved)) continue;
      if (/favicon|apple-touch-icon|1x1/i.test(resolved)) continue;
      return resolved;
    } catch {
      continue;
    }
  }
  return undefined;
}

async function fetchArticleOgImage(
  url: string,
  fetchFn: typeof fetch = fetch
): Promise<string | undefined> {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (
      host === "news.ycombinator.com" ||
      host === "lobste.rs" ||
      host === "example.org"
    ) {
      return undefined;
    }
    const res = await fetchFn(url, {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "KyberNews/1.0",
      },
      signal: AbortSignal.timeout(2200),
      cache: "no-store",
    });
    if (!res.ok) return undefined;
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("text/html") && !ct.includes("xhtml")) return undefined;
    const html = (await res.text()).slice(0, 65_000);
    return extractOgImageFromHtml(html, url);
  } catch {
    return undefined;
  }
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
    const ogUrl = `https://opengraph.githubassets.com/1/${repo.full_name}`;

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
        imageUrl: ogUrl,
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
    cover_image?: string | null;
    social_image?: string | null;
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
    const rawImg = row.cover_image || row.social_image || "";
    const imageUrl = rawImg && isSafeHttpUrl(rawImg) ? rawImg : undefined;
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
        ...(imageUrl ? { imageUrl } : {}),
      },
      publishedAt: row.published_at || new Date().toISOString(),
    });
  }
  return out;
}

export async function fetchLobstersStories(
  fetchFn: typeof fetch = fetch,
  limit = 6
): Promise<NormalizedLiveStory[]> {
  const res = await fetchFn("https://lobste.rs/hottest.json", {
    headers: {
      Accept: "application/json",
      "User-Agent": "KyberNews/1.0",
    },
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Lobsters status ${res.status}`);

  const rows = (await res.json()) as Array<{
    short_id?: string;
    title?: string;
    url?: string;
    comments_url?: string;
    score?: number;
    comment_count?: number;
    description_plain?: string;
    submitter_user?: string;
    tags?: string[];
    created_at?: string;
  }>;

  const out: NormalizedLiveStory[] = [];
  for (const row of rows) {
    if (!row.title) continue;
    const url = row.url && isSafeHttpUrl(row.url) ? row.url : row.comments_url;
    if (!url || !isSafeHttpUrl(url)) continue;

    const cleanTitle = stripHtml(row.title);
    const score = Number(row.score ?? 15);
    const comments = Number(row.comment_count ?? 0);
    const desc = stripHtml(row.description_plain || "").slice(0, 220);

    out.push({
      title: cleanTitle,
      summary:
        desc ||
        `Ranked on Lobsters (${score} pts, ${comments} replies${row.tags?.length ? ` · ${row.tags.slice(0, 3).join(", ")}` : ""}).`,
      sourceName: "Lobsters",
      sourceUrl: url,
      author: row.submitter_user || "Lobsters",
      category: classifyStoryCategory(cleanTitle, row.tags ?? ["dev"]),
      upvotes: Math.max(14, score * 2),
      repoStats: {
        lobstersScore: score,
        lobstersComments: comments,
      },
      publishedAt: row.created_at || new Date().toISOString(),
    });
    if (out.length >= limit) break;
  }
  return out;
}

export async function fetchHuggingFacePapers(
  fetchFn: typeof fetch = fetch,
  limit = 6
): Promise<NormalizedLiveStory[]> {
  const res = await fetchFn(
    `https://huggingface.co/api/daily_papers?limit=${Math.min(limit, 12)}`,
    {
      headers: { Accept: "application/json", "User-Agent": "KyberNews/1.0" },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    }
  );
  if (!res.ok) throw new Error(`HF Papers status ${res.status}`);

  const rows = (await res.json()) as Array<{
    title?: string;
    summary?: string;
    thumbnail?: string;
    publishedAt?: string;
    numComments?: number;
    paper?: {
      id?: string;
      title?: string;
      summary?: string;
      ai_summary?: string;
      ai_keywords?: string[];
      upvotes?: number;
      publishedAt?: string;
      authors?: Array<{ name?: string }>;
    };
  }>;

  const out: NormalizedLiveStory[] = [];
  for (const row of rows) {
    const paper = row.paper;
    const paperId = paper?.id;
    const rawTitle = paper?.title || row.title;
    if (!paperId || !rawTitle) continue;

    const url = `https://huggingface.co/papers/${encodeURIComponent(paperId)}`;
    if (!isSafeHttpUrl(url)) continue;

    const cleanTitle = stripHtml(rawTitle);
    const aiSummary = stripHtml(paper?.ai_summary || "");
    const rawSummary = stripHtml(paper?.summary || row.summary || "");
    const summary = (aiSummary || rawSummary).slice(0, 260);
    const firstAuthor = paper?.authors?.[0]?.name;
    const authorLabel =
      firstAuthor && (paper?.authors?.length ?? 0) > 1
        ? `${firstAuthor} et al.`
        : firstAuthor || "HF Research";
    const hfUpvotes = Number(paper?.upvotes ?? 0);
    const hfComments = Number(row.numComments ?? 0);
    const keywords = (paper?.ai_keywords ?? []).slice(0, 4);
    const imageUrl =
      row.thumbnail && isSafeHttpUrl(row.thumbnail) ? row.thumbnail : undefined;

    out.push({
      title: cleanTitle,
      summary: summary || "Daily featured AI research preprint on Hugging Face Papers.",
      sourceName: "Hugging Face Papers",
      sourceUrl: url,
      author: authorLabel,
      category: "AI",
      upvotes: Math.max(22, hfUpvotes > 0 ? hfUpvotes * 3 : 28),
      repoStats: {
        hfUpvotes,
        hfComments,
        paperId,
        ...(imageUrl ? { imageUrl } : {}),
      },
      publishedAt: row.publishedAt || paper?.publishedAt || new Date().toISOString(),
      bullets: [
        aiSummary || summary.slice(0, 155),
        keywords.length > 0
          ? `Key concepts: ${keywords.join(", ")}.`
          : `Research preprint indexed as arXiv:${paperId}.`,
      ].filter(Boolean),
      bodyText: rawSummary ? rawSummary.slice(0, 2200) : summary,
    });
    if (out.length >= limit) break;
  }
  return out;
}

export async function fetchSpaceflightNews(
  fetchFn: typeof fetch = fetch,
  limit = 5
): Promise<NormalizedLiveStory[]> {
  const res = await fetchFn(
    `https://api.spaceflightnewsapi.net/v4/articles/?limit=${Math.min(limit, 10)}`,
    {
      headers: { Accept: "application/json", "User-Agent": "KyberNews/1.0" },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    }
  );
  if (!res.ok) throw new Error(`Spaceflight status ${res.status}`);

  const data = (await res.json()) as {
    results?: Array<{
      title?: string;
      url?: string;
      image_url?: string;
      news_site?: string;
      summary?: string;
      published_at?: string;
      authors?: Array<{ name?: string }>;
    }>;
  };

  const out: NormalizedLiveStory[] = [];
  for (const item of data.results ?? []) {
    if (!item.title || !item.url || !isSafeHttpUrl(item.url)) continue;
    const cleanTitle = stripHtml(item.title);
    const cleanSummary = stripHtml(item.summary || "").slice(0, 240);
    const site = item.news_site || "Spaceflight News";
    const author = item.authors?.[0]?.name || site;
    const imageUrl =
      item.image_url && isSafeHttpUrl(item.image_url) ? item.image_url : undefined;

    out.push({
      title: cleanTitle,
      summary: cleanSummary || `Aerospace & deep-tech dispatch published via ${site}.`,
      sourceName: "Spaceflight News",
      sourceUrl: item.url,
      author,
      category: classifyStoryCategory(cleanTitle, ["space", "science", site]),
      upvotes: 32,
      repoStats: imageUrl ? { imageUrl } : {},
      publishedAt: item.published_at || new Date().toISOString(),
    });
    if (out.length >= limit) break;
  }
  return out;
}

async function syncYahooEquities(
  fetchFn: typeof fetch = fetch
): Promise<{ updated: number; error?: string }> {
  const symbols: Array<{ dbSymbol: string; yahooSymbol: string }> = [
    { dbSymbol: "NVDA", yahooSymbol: "NVDA" },
    { dbSymbol: "AAPL", yahooSymbol: "AAPL" },
    { dbSymbol: "MSFT", yahooSymbol: "MSFT" },
  ];

  const { db } = getDb();
  const now = new Date().toISOString();
  let updated = 0;

  await Promise.all(
    symbols.map(async ({ dbSymbol, yahooSymbol }) => {
      try {
        const res = await fetchFn(
          `https://query1.finance.yahoo.com/v8/finance/chart/${yahooSymbol}?interval=1d&range=5d`,
          {
            headers: { "User-Agent": "KyberNews/1.0" },
            signal: AbortSignal.timeout(5000),
            cache: "no-store",
          }
        );
        if (!res.ok) return;
        const payload = (await res.json()) as {
          chart?: {
            result?: Array<{
              meta?: {
                regularMarketPrice?: number;
                regularMarketChangePercent?: number;
                chartPreviousClose?: number;
              };
              indicators?: {
                quote?: Array<{ close?: Array<number | null> }>;
              };
            }>;
          };
        };

        const result = payload.chart?.result?.[0];
        const meta = result?.meta;
        if (!meta || typeof meta.regularMarketPrice !== "number") return;

        const price = Number(meta.regularMarketPrice.toFixed(2));
        const rawChange =
          typeof meta.regularMarketChangePercent === "number"
            ? meta.regularMarketChangePercent
            : meta.chartPreviousClose
            ? ((price - meta.chartPreviousClose) / meta.chartPreviousClose) * 100
            : 0;
        const changePct = Number(rawChange.toFixed(2));

        const rawCloses = (result?.indicators?.quote?.[0]?.close ?? []).filter(
          (v): v is number => typeof v === "number" && Number.isFinite(v)
        );
        const sparkline =
          rawCloses.length >= 2
            ? rawCloses.map((v) => Number(v.toFixed(2)))
            : [price];

        const existing = db
          .select()
          .from(schema.marketSnapshots)
          .where(eq(schema.marketSnapshots.symbol, dbSymbol))
          .get();

        if (existing) {
          db.update(schema.marketSnapshots)
            .set({
              price,
              changePct,
              sparklineJson: JSON.stringify(sparkline.slice(-7)),
              isLive: true,
              updatedAt: now,
            })
            .where(eq(schema.marketSnapshots.id, existing.id))
            .run();
          updated += 1;
        }
      } catch {
        // Keep existing snapshot on upstream error.
      }
    })
  );

  return { updated };
}

function upsertCryptoSnapshot(symbol: string, price: number, changePct: number, now: string): boolean {
  const { db } = getDb();
  const existing = db
    .select()
    .from(schema.marketSnapshots)
    .where(eq(schema.marketSnapshots.symbol, symbol))
    .get();

  if (!existing) return false;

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
  return true;
}

async function syncCryptoFromCoinGecko(fetchFn: typeof fetch): Promise<number> {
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

  const now = new Date().toISOString();
  let updated = 0;
  for (const m of mapping) {
    const quote = data[m.id];
    if (!quote || typeof quote.usd !== "number") continue;
    const price = Number(quote.usd.toFixed(2));
    const changePct = Number((quote.usd_24h_change ?? 0).toFixed(2));
    if (upsertCryptoSnapshot(m.symbol, price, changePct, now)) {
      updated += 1;
    }
  }
  return updated;
}

async function syncCryptoFromKraken(fetchFn: typeof fetch): Promise<number> {
  const res = await fetchFn(
    "https://api.kraken.com/0/public/Ticker?pair=XBTUSD,ETHUSD,SOLUSD",
    { signal: AbortSignal.timeout(5000), cache: "no-store" }
  );
  if (!res.ok) throw new Error(`Kraken status ${res.status}`);
  const payload = (await res.json()) as {
    error?: string[];
    result?: Record<string, { c?: [string, string]; o?: string }>;
  };
  const result = payload.result;
  if (!result) return 0;

  const pairs: Array<{ keys: string[]; symbol: string }> = [
    { keys: ["XXBTZUSD", "XBTUSD"], symbol: "BTC" },
    { keys: ["XETHZUSD", "ETHUSD"], symbol: "ETH" },
    { keys: ["SOLUSD"], symbol: "SOL" },
  ];

  const now = new Date().toISOString();
  let updated = 0;
  for (const p of pairs) {
    const entry = p.keys.map((k) => result[k]).find(Boolean);
    const last = entry?.c?.[0] ? Number(entry.c[0]) : NaN;
    const open = entry?.o ? Number(entry.o) : NaN;
    if (!Number.isFinite(last) || last <= 0) continue;
    const price = Number(last.toFixed(2));
    const changePct =
      Number.isFinite(open) && open > 0
        ? Number((((last - open) / open) * 100).toFixed(2))
        : 0;
    if (upsertCryptoSnapshot(p.symbol, price, changePct, now)) {
      updated += 1;
    }
  }
  return updated;
}

export async function syncLiveMarkets(
  fetchFn: typeof fetch = fetch
): Promise<{ updated: number; error?: string }> {
  let cryptoUpdated = 0;
  let cryptoErr: string | undefined;

  const syncCrypto = async () => {
    try {
      cryptoUpdated = await syncCryptoFromCoinGecko(fetchFn);
    } catch (err: unknown) {
      cryptoErr = err instanceof Error ? err.message : "Crypto sync unavailable";
    }
    if (cryptoUpdated === 0) {
      try {
        cryptoUpdated = await syncCryptoFromKraken(fetchFn);
        if (cryptoUpdated > 0) cryptoErr = undefined;
      } catch (err: unknown) {
        if (!cryptoErr) {
          cryptoErr = err instanceof Error ? err.message : "Crypto fallback unavailable";
        }
      }
    }
  };

  const [, eqRes] = await Promise.all([syncCrypto(), syncYahooEquities(fetchFn)]);
  const totalUpdated = cryptoUpdated + eqRes.updated;
  return {
    updated: totalUpdated,
    error: totalUpdated === 0 ? cryptoErr || "Market sync unavailable" : undefined,
  };
}

function insertNormalizedLiveStory(
  item: NormalizedLiveStory,
  idx: number,
  existingSlugsSet: Set<string>,
  now: string,
  preferredSlug?: string
): string {
  const { db } = getDb();
  let slug =
    preferredSlug ||
    slugify(item.title).slice(0, 64) ||
    `story-${Date.now()}-${idx}`;
  if (existingSlugsSet.has(slug)) {
    slug = `${slug}-${Date.now().toString().slice(-4)}-${idx}`;
  }
  existingSlugsSet.add(slug);

  const catStyle = CATEGORY_STYLE[item.category];
  const coverVariant =
    idx % 2 === 0 ? catStyle.cover : COVER_ROTATION[idx % COVER_ROTATION.length];

  const intel = buildIntelligenceProfile(
    item.title,
    item.summary,
    item.sourceName,
    item.category,
    item.repoStats,
    item.upvotes
  );
  const bullets = item.bullets && item.bullets.length > 0 ? item.bullets : intel.bullets;

  const bullishBase = Math.max(8, Math.floor(item.upvotes * 0.28));
  const skepticBase = Math.max(3, Math.floor(bullishBase * 0.34));

  db.insert(schema.stories)
    .values({
      slug,
      title: item.title,
      summary: item.summary,
      crispyTakeJson: JSON.stringify(bullets),
      whyItMatters: intel.whyItMatters,
      bullCase: intel.bullCase,
      bearCase: intel.bearCase,
      signalScore: intel.signalScore,
      body: item.bodyText || `${item.summary}\n\nIndexed live from ${item.sourceName}.`,
      category: item.category,
      sourceName: item.sourceName,
      sourceUrl: item.sourceUrl,
      domain: extractDomain(item.sourceUrl),
      author: item.author,
      readMinutes: item.bodyText && item.bodyText.length > 450 ? 3 : 2,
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

  return slug;
}

export async function syncLiveEverything(
  fetchFn: typeof fetch = fetch
): Promise<{
  insertedStories: number;
  updatedMarkets: number;
  sources: Array<{ source: string; label: string; count: number; status: string; message: string }>;
}> {
  const { db } = getDb();
  const now = new Date().toISOString();
  const incoming: NormalizedLiveStory[] = [];

  const fetchers: Array<{
    key: string;
    label: string;
    run: () => Promise<NormalizedLiveStory[]>;
  }> = [
    { key: "hn", label: "Hacker News", run: () => fetchHackerNewsStories(fetchFn, 8) },
    { key: "github", label: "GitHub Trending", run: () => fetchGitHubTrendingRepos(fetchFn, 5) },
    { key: "lobsters", label: "Lobsters", run: () => fetchLobstersStories(fetchFn, 6) },
    { key: "hf", label: "HF Papers", run: () => fetchHuggingFacePapers(fetchFn, 6) },
    { key: "spaceflight", label: "Spaceflight", run: () => fetchSpaceflightNews(fetchFn, 5) },
    { key: "devto", label: "DEV", run: () => fetchDevToStories(fetchFn, 5) },
  ];

  const settled = await Promise.allSettled(fetchers.map((f) => f.run()));
  const sources: Array<{
    source: string;
    label: string;
    count: number;
    status: string;
    message: string;
  }> = [];

  settled.forEach((result, idx) => {
    const meta = fetchers[idx];
    if (result.status === "fulfilled") {
      incoming.push(...result.value);
      sources.push({
        source: meta.key,
        label: meta.label,
        count: result.value.length,
        status: "ok",
        message: `Fetched ${result.value.length} items from ${meta.label}`,
      });
    } else {
      sources.push({
        source: meta.key,
        label: meta.label,
        count: 0,
        status: "fallback",
        message:
          result.reason instanceof Error ? result.reason.message : `${meta.label} skipped`,
      });
    }
  });

  const existingRows = db
    .select({
      id: schema.stories.id,
      sourceUrl: schema.stories.sourceUrl,
      repoStatsJson: schema.stories.repoStatsJson,
    })
    .from(schema.stories)
    .all();

  const existingByUrl = new Map(existingRows.map((r) => [r.sourceUrl, r]));
  const existingSlugs = new Set(
    db
      .select({ slug: schema.stories.slug })
      .from(schema.stories)
      .all()
      .map((r) => r.slug)
  );

  // Enrich stories without an API-provided image via lightweight og:image lookup
  const needsOg = incoming
    .filter((item) => !item.repoStats.imageUrl)
    .slice(0, 10);
  if (needsOg.length > 0) {
    await Promise.allSettled(
      needsOg.map(async (item) => {
        const og = await fetchArticleOgImage(item.sourceUrl, fetchFn);
        if (og) item.repoStats.imageUrl = og;
      })
    );
  }

  let insertedStories = 0;
  for (let i = 0; i < incoming.length; i++) {
    const item = incoming[i];
    const existing = existingByUrl.get(item.sourceUrl);
    if (existing) {
      if (item.repoStats.imageUrl) {
        try {
          const prevStats = JSON.parse(existing.repoStatsJson || "{}") as RepoStats;
          if (!prevStats.imageUrl) {
            db.update(schema.stories)
              .set({
                repoStatsJson: JSON.stringify({
                  ...prevStats,
                  imageUrl: item.repoStats.imageUrl,
                }),
              })
              .where(eq(schema.stories.id, existing.id))
              .run();
          }
        } catch {
          // Ignore malformed json on legacy rows.
        }
      }
      continue;
    }
    existingByUrl.set(item.sourceUrl, {
      id: -1,
      sourceUrl: item.sourceUrl,
      repoStatsJson: "{}",
    });

    insertNormalizedLiveStory(item, i, existingSlugs, now);
    insertedStories += 1;
  }

  const mkt = await syncLiveMarkets(fetchFn);
  sources.push({
    source: "markets",
    label: "Live Markets",
    count: mkt.updated,
    status: mkt.error ? "fallback" : "ok",
    message: mkt.error || `Updated ${mkt.updated} live crypto & equity tickers`,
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

let activeSyncPromise: Promise<{
  insertedStories: number;
  updatedMarkets: number;
  sources: Array<{ source: string; label: string; count: number; status: string; message: string }>;
}> | null = null;

export async function syncLiveIfStale(maxAgeMs = 180_000): Promise<{
  triggered: boolean;
  insertedStories: number;
  updatedMarkets: number;
  lastSyncedAt: string;
}> {
  const { db } = getDb();
  const last = db
    .select()
    .from(schema.syncRuns)
    .orderBy(desc(schema.syncRuns.id))
    .limit(1)
    .get();

  const lastMs = last?.createdAt ? new Date(last.createdAt).getTime() : 0;
  if (last && Date.now() - lastMs < maxAgeMs) {
    return {
      triggered: false,
      insertedStories: 0,
      updatedMarkets: 0,
      lastSyncedAt: last.createdAt,
    };
  }

  if (!activeSyncPromise) {
    activeSyncPromise = syncLiveEverything().finally(() => {
      activeSyncPromise = null;
    });
  }
  const result = await activeSyncPromise;
  return {
    triggered: true,
    insertedStories: result.insertedStories,
    updatedMarkets: result.updatedMarkets,
    lastSyncedAt: new Date().toISOString(),
  };
}

let activeMarketSyncPromise: Promise<{ updated: number; error?: string }> | null = null;
let lastMarketSyncAttemptMs = 0;

/**
 * Syncs crypto and equity tickers if any snapshot is un-live or older than maxAgeMs,
 * coalescing concurrent callers and applying a short cooldown after upstream failures.
 */
export async function syncLiveMarketsIfStale(
  maxAgeMs = 120_000,
  fetchFn: typeof fetch = fetch
): Promise<{ triggered: boolean; updated: number }> {
  const { db } = getDb();
  const rows = db
    .select({
      isLive: schema.marketSnapshots.isLive,
      updatedAt: schema.marketSnapshots.updatedAt,
    })
    .from(schema.marketSnapshots)
    .all();

  const allLive = rows.length > 0 && rows.every((r) => Boolean(r.isLive));
  const oldestMs =
    rows.length > 0
      ? Math.min(...rows.map((r) => new Date(r.updatedAt).getTime() || 0))
      : 0;

  if (allLive && Date.now() - oldestMs < maxAgeMs) {
    return { triggered: false, updated: 0 };
  }

  if (!activeMarketSyncPromise && Date.now() - lastMarketSyncAttemptMs < 20_000) {
    return { triggered: false, updated: 0 };
  }

  if (!activeMarketSyncPromise) {
    lastMarketSyncAttemptMs = Date.now();
    activeMarketSyncPromise = syncLiveMarkets(fetchFn).finally(() => {
      activeMarketSyncPromise = null;
    });
  }

  const res = await activeMarketSyncPromise;
  return { triggered: true, updated: res.updated };
}

function findStoryBySlugOrCollision(slug: string, readerId?: string): StoryRecord | null {
  const exact = getStoryBySlug(slug, readerId);
  if (exact) return exact;

  const { db } = getDb();
  const baseSlug = slug.replace(/-\d{4}-\d+$/, "");
  if (!baseSlug) return null;

  const candidates = db
    .select({ slug: schema.stories.slug })
    .from(schema.stories)
    .where(like(schema.stories.slug, `${baseSlug.slice(0, 32)}%`))
    .limit(8)
    .all();

  for (const c of candidates) {
    if (c.slug === slug || c.slug.replace(/-\d{4}-\d+$/, "") === baseSlug) {
      return getStoryBySlug(c.slug, readerId);
    }
  }
  return null;
}

/**
 * Resolves a story slug even across cold serverless containers by syncing live feeds
 * on cache miss and falling back to HN Algolia search for recently rotated items.
 */
export async function resolveOrSyncStoryBySlug(
  slug: string,
  readerId?: string,
  fetchFn: typeof fetch = fetch
): Promise<StoryRecord | null> {
  const initial = findStoryBySlugOrCollision(slug, readerId);
  if (initial) return initial;

  try {
    await syncLiveIfStale(25_000);
  } catch {
    // Continue to targeted lookup if full sync fails.
  }

  const afterSync = findStoryBySlugOrCollision(slug, readerId);
  if (afterSync) return afterSync;

  const queryText = slug.replace(/-\d{4}-\d+$/, "").replace(/-/g, " ").trim();
  if (!queryText) return null;

  try {
    const res = await fetchFn(
      `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(queryText)}&tags=story&hitsPerPage=8`,
      { signal: AbortSignal.timeout(4000), cache: "no-store" }
    );
    if (!res.ok) return null;

    const payload = (await res.json()) as {
      hits?: Array<{
        objectID?: string;
        title?: string;
        url?: string | null;
        author?: string;
        points?: number;
        num_comments?: number;
        story_text?: string | null;
        created_at?: string;
      }>;
    };

    const baseSlug = slug.replace(/-\d{4}-\d+$/, "");
    const match = (payload.hits ?? []).find((hit) => {
      if (!hit.title) return false;
      const hitSlug = slugify(stripHtml(hit.title)).slice(0, 64);
      return (
        hitSlug === baseSlug ||
        (baseSlug.length >= 16 && hitSlug.startsWith(baseSlug.slice(0, 24)))
      );
    });

    if (!match || !match.title) return null;

    const cleanTitle = stripHtml(match.title);
    const sourceUrl =
      match.url && isSafeHttpUrl(match.url)
        ? match.url
        : `https://news.ycombinator.com/item?id=${match.objectID}`;
    const { db } = getDb();
    const existingByUrl = db
      .select({ slug: schema.stories.slug })
      .from(schema.stories)
      .where(eq(schema.stories.sourceUrl, sourceUrl))
      .get();
    if (existingByUrl) {
      return getStoryBySlug(existingByUrl.slug, readerId);
    }

    const hnScore = Number(match.points ?? 40);
    const hnComments = Number(match.num_comments ?? 0);
    const cleanText = match.story_text ? stripHtml(match.story_text).slice(0, 220) : "";
    const ogImage = await fetchArticleOgImage(sourceUrl, fetchFn).catch(() => undefined);

    const existingSlugs = new Set(
      db.select({ slug: schema.stories.slug }).from(schema.stories).all().map((r) => r.slug)
    );
    const insertedSlug = insertNormalizedLiveStory(
      {
        title: cleanTitle,
        summary:
          cleanText ||
          `Ranked among top engineering discussions on Hacker News (${hnScore} pts, ${hnComments} replies).`,
        sourceName: "Hacker News",
        sourceUrl,
        author: match.author || "HN Builder",
        category: classifyStoryCategory(cleanTitle),
        upvotes: Math.max(12, hnScore),
        repoStats: {
          hnScore,
          hnComments,
          ...(ogImage ? { imageUrl: ogImage } : {}),
        },
        publishedAt: match.created_at || new Date().toISOString(),
      },
      0,
      existingSlugs,
      new Date().toISOString(),
      slug
    );

    return getStoryBySlug(insertedSlug, readerId);
  } catch {
    return null;
  }
}
