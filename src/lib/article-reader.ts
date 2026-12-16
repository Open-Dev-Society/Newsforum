import { stripHtml } from "@/lib/live-sync";
import { isSafeHttpUrl } from "@/lib/utils";
import type { StoryRecord } from "@/types";

export interface EnrichedArticle {
  paragraphs: string[];
  headings: string[];
  author?: string;
  siteName?: string;
  publishedTime?: string;
  readMinutes?: number;
  topics?: string[];
  github?: {
    fullName: string;
    stars: number;
    forks: number;
    openIssues: number;
    language?: string;
    license?: string;
    homepage?: string;
  };
  paper?: {
    arxivId: string;
    arxivUrl: string;
    pdfUrl: string;
    authors: string[];
    keywords: string[];
    githubRepo?: string;
  };
  fetchedFromSource: boolean;
}

const CACHE_TTL_MS = 15 * 60_000;
const readerCache = new Map<string, { data: EnrichedArticle; expiresAt: number }>();

function getCached(key: string): EnrichedArticle | null {
  const hit = readerCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    readerCache.delete(key);
    return null;
  }
  return hit.data;
}

function setCached(key: string, data: EnrichedArticle): void {
  if (readerCache.size >= 100) {
    const firstKey = readerCache.keys().next().value;
    if (firstKey) readerCache.delete(firstKey);
  }
  readerCache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

function cleanMarkdownReadme(md: string): string[] {
  const withoutCode = md.replace(/```[\s\S]*?```/g, "\n");
  const withoutHtml = withoutCode
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ");
  const lines = withoutHtml
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) return true;
      if (/^!\[.*\]\(.*\)$/.test(line)) return false;
      if (/^\[!\[.*\]\(.*\)\]\(.*\)$/.test(line)) return false;
      if (/^[-*_]{3,}$/.test(line)) return false;
      if (/^\s*\|.*\|\s*$/.test(line)) return false;
      return true;
    })
    .map((line) =>
      line
        .replace(/^#{1,6}\s+/, "")
        .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/\*([^*]+)\*/g, "$1")
        .replace(/\s+/g, " ")
        .trim()
    );

  const blocks: string[] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (!line) {
      if (current.length > 0) {
        const joined = current.join(" ").trim();
        if (joined.length >= 45) blocks.push(joined);
        current = [];
      }
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) {
    const joined = current.join(" ").trim();
    if (joined.length >= 45) blocks.push(joined);
  }

  return blocks.slice(0, 7);
}

function parseMetaTag(html: string, names: string[]): string | undefined {
  const metaRegex = /<meta\s+[^>]*>/gi;
  let match: RegExpExecArray | null;
  const target = new Set(names.map((n) => n.toLowerCase()));
  while ((match = metaRegex.exec(html)) !== null) {
    const tag = match[0];
    const keyMatch = tag.match(/(?:property|name)=["']([^"']+)["']/i);
    if (!keyMatch || !target.has(keyMatch[1].toLowerCase())) continue;
    const valMatch = tag.match(/content=["']([^"']+)["']/i);
    if (valMatch?.[1]) return stripHtml(valMatch[1]);
  }
  return undefined;
}

export function extractReadableFromHtml(html: string): {
  paragraphs: string[];
  headings: string[];
  author?: string;
  siteName?: string;
  publishedTime?: string;
  readMinutes?: number;
} {
  const headSlice = html.slice(0, 30_000);
  const author = parseMetaTag(headSlice, ["author", "article:author", "parsely-author"]);
  const siteName = parseMetaTag(headSlice, ["og:site_name", "application-name"]);
  const publishedTime = parseMetaTag(headSlice, [
    "article:published_time",
    "og:published_time",
    "pubdate",
    "date",
  ]);

  const articleMatch =
    html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i) ||
    html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ||
    html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);

  const scope = (articleMatch?.[1] || html)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, " ")
    .replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, " ")
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, " ")
    .replace(/<aside\b[^>]*>[\s\S]*?<\/aside>/gi, " ");

  const headings: string[] = [];
  const hRegex = /<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/gi;
  let hm: RegExpExecArray | null;
  while ((hm = hRegex.exec(scope)) !== null) {
    const clean = stripHtml(hm[1]);
    if (clean.length >= 8 && clean.length <= 120 && !headings.includes(clean)) {
      headings.push(clean);
    }
    if (headings.length >= 6) break;
  }

  const paragraphs: string[] = [];
  const seen = new Set<string>();
  const pRegex = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
  let pm: RegExpExecArray | null;
  let totalWords = 0;

  while ((pm = pRegex.exec(scope)) !== null) {
    const text = stripHtml(pm[1]);
    if (text.length < 55) continue;
    if (
      /cookie|subscribe to our|sign up for|privacy policy|terms of service|all rights reserved|javascript is disabled/i.test(
        text
      )
    ) {
      continue;
    }
    const sig = text.slice(0, 60).toLowerCase();
    if (seen.has(sig)) continue;
    seen.add(sig);
    totalWords += text.split(/\s+/).length;
    paragraphs.push(text);
    if (paragraphs.length >= 10) break;
  }

  return {
    paragraphs,
    headings,
    author,
    siteName,
    publishedTime,
    readMinutes: totalWords > 0 ? Math.max(1, Math.round(totalWords / 210)) : undefined,
  };
}

async function enrichGitHubRepo(url: string): Promise<EnrichedArticle | null> {
  const m = url.match(/^https?:\/\/github\.com\/([^/\s#?]+)\/([^/\s#?]+)/i);
  if (!m) return null;
  const owner = m[1];
  const repo = m[2].replace(/\.git$/i, "");
  if (!owner || !repo || owner === "trending" || owner === "topics") return null;

  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "DearLocalhost/1.0",
  };

  const [repoRes, readmeRes] = await Promise.all([
    fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers,
      signal: AbortSignal.timeout(2600),
      cache: "no-store",
    }).catch(() => null),
    fetch(`https://api.github.com/repos/${owner}/${repo}/readme`, {
      headers: {
        Accept: "application/vnd.github.raw+json",
        "User-Agent": "DearLocalhost/1.0",
      },
      signal: AbortSignal.timeout(2600),
      cache: "no-store",
    }).catch(() => null),
  ]);

  let githubMeta: EnrichedArticle["github"];
  let topics: string[] = [];

  if (repoRes?.ok) {
    const data = (await repoRes.json()) as {
      full_name?: string;
      stargazers_count?: number;
      forks_count?: number;
      open_issues_count?: number;
      language?: string | null;
      license?: { spdx_id?: string; name?: string } | null;
      homepage?: string | null;
      topics?: string[];
    };
    githubMeta = {
      fullName: data.full_name || `${owner}/${repo}`,
      stars: Number(data.stargazers_count ?? 0),
      forks: Number(data.forks_count ?? 0),
      openIssues: Number(data.open_issues_count ?? 0),
      language: data.language || undefined,
      license:
        data.license?.spdx_id && data.license.spdx_id !== "NOASSERTION"
          ? data.license.spdx_id
          : data.license?.name || undefined,
      homepage: data.homepage && isSafeHttpUrl(data.homepage) ? data.homepage : undefined,
    };
    topics = (data.topics ?? []).slice(0, 8);
  }

  let paragraphs: string[] = [];
  if (readmeRes?.ok) {
    const md = (await readmeRes.text()).slice(0, 40_000);
    paragraphs = cleanMarkdownReadme(md);
  }

  return {
    paragraphs,
    headings: [],
    siteName: "GitHub",
    topics,
    github: githubMeta,
    fetchedFromSource: Boolean(repoRes?.ok || readmeRes?.ok),
  };
}

async function enrichHuggingFacePaper(paperId: string): Promise<EnrichedArticle | null> {
  const res = await fetch(
    `https://huggingface.co/api/papers/${encodeURIComponent(paperId)}`,
    {
      headers: { Accept: "application/json", "User-Agent": "DearLocalhost/1.0" },
      signal: AbortSignal.timeout(2600),
      cache: "no-store",
    }
  ).catch(() => null);

  const arxivUrl = `https://arxiv.org/abs/${encodeURIComponent(paperId)}`;
  const pdfUrl = `https://arxiv.org/pdf/${encodeURIComponent(paperId)}`;

  if (!res?.ok) {
    return {
      paragraphs: [],
      headings: [],
      paper: { arxivId: paperId, arxivUrl, pdfUrl, authors: [], keywords: [] },
      fetchedFromSource: false,
    };
  }

  const data = (await res.json()) as {
    summary?: string;
    ai_summary?: string;
    ai_keywords?: string[];
    authors?: Array<{ name?: string }>;
    githubRepo?: string;
    publishedAt?: string;
  };

  const abstract = stripHtml(data.summary || "");
  const sentences = abstract
    .split(/(?<=[.!?])\s+/)
    .reduce<string[]>((acc, sentence) => {
      const last = acc[acc.length - 1];
      if (!last || last.length > 260) acc.push(sentence);
      else acc[acc.length - 1] = `${last} ${sentence}`;
      return acc;
    }, [])
    .filter((p) => p.length > 25);

  return {
    paragraphs: sentences,
    headings: [],
    siteName: "Hugging Face Papers",
    publishedTime: data.publishedAt,
    paper: {
      arxivId: paperId,
      arxivUrl,
      pdfUrl,
      authors: (data.authors ?? [])
        .map((a) => a.name)
        .filter((n): n is string => Boolean(n))
        .slice(0, 12),
      keywords: (data.ai_keywords ?? []).slice(0, 8),
      githubRepo:
        data.githubRepo && isSafeHttpUrl(data.githubRepo) ? data.githubRepo : undefined,
    },
    fetchedFromSource: true,
  };
}

export async function enrichStoryForReader(
  story: StoryRecord
): Promise<EnrichedArticle> {
  const cacheKey = `${story.id}:${story.sourceUrl}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  let enriched: EnrichedArticle = {
    paragraphs: [],
    headings: [],
    fetchedFromSource: false,
  };

  if (story.repoStats?.paperId) {
    const paperRes = await enrichHuggingFacePaper(story.repoStats.paperId);
    if (paperRes) enriched = paperRes;
  } else if (/^https?:\/\/github\.com\/[^/]+\/[^/]+/i.test(story.sourceUrl)) {
    const ghRes = await enrichGitHubRepo(story.sourceUrl);
    if (ghRes) enriched = ghRes;
  } else if (isSafeHttpUrl(story.sourceUrl)) {
    try {
      const host = new URL(story.sourceUrl).hostname.toLowerCase();
      if (host !== "example.org") {
        const res = await fetch(story.sourceUrl, {
          headers: {
            Accept: "text/html,application/xhtml+xml",
            "User-Agent": "DearLocalhost/1.0",
          },
          signal: AbortSignal.timeout(2600),
          cache: "no-store",
        });
        if (res.ok) {
          const ct = res.headers.get("content-type") || "";
          if (ct.includes("text/html") || ct.includes("xhtml")) {
            const html = (await res.text()).slice(0, 180_000);
            const extracted = extractReadableFromHtml(html);
            enriched = {
              ...extracted,
              fetchedFromSource: extracted.paragraphs.length > 0,
            };
          }
        }
      }
    } catch {
      // Fallback cleanly to stored DB copy.
    }
  }

  setCached(cacheKey, enriched);
  return enriched;
}
