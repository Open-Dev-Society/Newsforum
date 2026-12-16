import { inferScienceDiscipline } from "@/lib/science-discipline";
import { isSafeHttpUrl } from "@/lib/utils";
import type { NormalizedLiveStory, ScienceDiscipline } from "@/types";
export { inferScienceDiscipline };

const XML_ENTITY_MAP: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#039;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&ndash;": "-",
  "&mdash;": "--",
};

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&(amp|lt|gt|quot|apos|nbsp|ndash|mdash|#0?39);/gi, (m) => {
      return XML_ENTITY_MAP[m.toLowerCase()] ?? m;
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

function unwrapCdata(raw: string): string {
  return raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
}

function cleanXmlText(raw: string): string {
  return decodeXmlEntities(unwrapCdata(raw))
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractBlocks(xml: string, tagName: string): string[] {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "gi");
  const out: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(xml)) !== null) {
    out.push(match[1]);
  }
  return out;
}

function extractTagRaw(block: string, tagName: string): string {
  const escaped = tagName.replace(":", "\\:");
  const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "i");
  const m = block.match(re);
  return m ? m[1] : "";
}

function extractTagText(block: string, tagName: string): string {
  const raw = extractTagRaw(block, tagName);
  return raw ? cleanXmlText(raw) : "";
}

function extractAllTagTexts(block: string, tagName: string): string[] {
  const escaped = tagName.replace(":", "\\:");
  const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "gi");
  const out: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(block)) !== null) {
    const cleaned = cleanXmlText(match[1]);
    if (cleaned) out.push(cleaned);
  }
  return out;
}

function mapQuantaCategoriesToDiscipline(cats: string[], text: string): ScienceDiscipline {
  const joined = cats.join(" ").toLowerCase();
  if (joined.includes("math")) return "math";
  if (joined.includes("chem")) return "chemistry";
  if (joined.includes("bio")) return "biology";
  if (joined.includes("phys")) return "physics";
  return inferScienceDiscipline(text, "physics");
}

function interleaveByDiscipline(
  items: NormalizedLiveStory[],
  limit: number
): NormalizedLiveStory[] {
  const buckets = new Map<ScienceDiscipline, NormalizedLiveStory[]>([
    ["physics", []],
    ["chemistry", []],
    ["math", []],
    ["biology", []],
  ]);

  for (const item of items) {
    const disc = item.repoStats.scienceDiscipline ?? "physics";
    buckets.get(disc)?.push(item);
  }

  const order: ScienceDiscipline[] = ["physics", "chemistry", "math", "biology"];
  const picked: NormalizedLiveStory[] = [];
  let round = 0;

  while (picked.length < limit) {
    let addedInRound = false;
    for (const d of order) {
      const list = buckets.get(d);
      if (list && list[round]) {
        picked.push(list[round]);
        addedInRound = true;
        if (picked.length >= limit) break;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  return picked;
}

/**
 * Fetches long-form science journalism from Quanta Magazine's RSS feed.
 */
export async function fetchQuantaStories(
  fetchFn: typeof fetch = fetch,
  limit = 4
): Promise<NormalizedLiveStory[]> {
  const res = await fetchFn("https://api.quantamagazine.org/feed/", {
    headers: { Accept: "application/rss+xml, application/xml", "User-Agent": "DearLocalhost/1.0" },
    signal: AbortSignal.timeout(6500),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Quanta RSS status ${res.status}`);

  const xml = await res.text();
  const blocks = extractBlocks(xml, "item");
  const out: NormalizedLiveStory[] = [];

  for (const block of blocks) {
    const title = extractTagText(block, "title");
    const link = extractTagText(block, "link");
    if (!title || !link || !isSafeHttpUrl(link)) continue;

    const cats = extractAllTagTexts(block, "category");
    const rawDesc = extractTagRaw(block, "description");
    const strippedDesc = cleanXmlText(
      unwrapCdata(rawDesc).replace(/<p>The post[\s\S]*?<\/p>/gi, "")
    );
    const summary = (
      strippedDesc || "In-depth science reporting published by Quanta Magazine."
    ).slice(0, 260);

    const contentRaw = unwrapCdata(extractTagRaw(block, "content:encoded"));
    const imgMatch = contentRaw.match(
      /https:\/\/www\.quantamagazine\.org\/wp-content\/uploads\/[^"'\s<>]+\.(?:jpg|jpeg|png|webp)/i
    );
    const imageUrl =
      imgMatch?.[0] && isSafeHttpUrl(imgMatch[0]) ? imgMatch[0] : undefined;

    const author = extractTagText(block, "dc:creator") || "Quanta Magazine";
    const pubDate = extractTagText(block, "pubDate");
    const publishedAt =
      pubDate && !Number.isNaN(new Date(pubDate).getTime())
        ? new Date(pubDate).toISOString()
        : new Date().toISOString();
    const discipline = mapQuantaCategoriesToDiscipline(cats, `${title} ${summary}`);

    out.push({
      title,
      summary,
      sourceName: "Quanta Magazine",
      sourceUrl: link,
      author,
      category: "Science",
      upvotes: 44,
      repoStats: {
        scienceDiscipline: discipline,
        ...(imageUrl ? { imageUrl } : {}),
      },
      publishedAt,
      bullets: [
        summary.slice(0, 155),
        `Discipline: ${discipline.charAt(0).toUpperCase() + discipline.slice(1)} · Long-form feature on Quanta Magazine.`,
      ],
    });
    if (out.length >= limit) break;
  }

  if (out.length === 0) {
    throw new Error("Quanta RSS returned no parseable items");
  }

  return out;
}

/**
 * Fetches balanced Physics, Chemistry, and Biology news from Phys.org discipline RSS feeds.
 */
export async function fetchPhysOrgStories(
  fetchFn: typeof fetch = fetch,
  limit = 6
): Promise<NormalizedLiveStory[]> {
  const feeds: Array<{ discipline: ScienceDiscipline; url: string }> = [
    { discipline: "physics", url: "https://phys.org/rss-feed/physics-news/" },
    { discipline: "chemistry", url: "https://phys.org/rss-feed/chemistry-news/" },
    { discipline: "biology", url: "https://phys.org/rss-feed/biology-news/" },
  ];

  const settled = await Promise.allSettled(
    feeds.map(async (f) => {
      const res = await fetchFn(f.url, {
        headers: { Accept: "application/rss+xml, application/xml", "User-Agent": "DearLocalhost/1.0" },
        signal: AbortSignal.timeout(6500),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`Phys.org ${f.discipline} status ${res.status}`);
      const xml = await res.text();
      const blocks = extractBlocks(xml, "item");
      const items: NormalizedLiveStory[] = [];

      for (const block of blocks) {
        const title = extractTagText(block, "title");
        const link = extractTagText(block, "link");
        if (!title || !link || !isSafeHttpUrl(link)) continue;

        const summary = (
          extractTagText(block, "description") ||
          `Peer-reviewed research briefing in ${f.discipline} reported via Phys.org.`
        ).slice(0, 260);
        const sectionTag = extractTagText(block, "category");
        const pubDate = extractTagText(block, "pubDate");
        const publishedAt =
          pubDate && !Number.isNaN(new Date(pubDate).getTime())
            ? new Date(pubDate).toISOString()
            : new Date().toISOString();

        items.push({
          title,
          summary,
          sourceName: "Phys.org",
          sourceUrl: link,
          author: "Phys.org Desk",
          category: "Science",
          upvotes: 34,
          repoStats: {
            scienceDiscipline: f.discipline,
          },
          publishedAt,
          bullets: [
            summary.slice(0, 155),
            sectionTag
              ? `Filed under ${sectionTag} (${f.discipline}) on Phys.org.`
              : `Indexed from Phys.org ${f.discipline} desk.`,
          ],
        });
        if (items.length >= 3) break;
      }
      return items;
    })
  );

  const collected: NormalizedLiveStory[] = [];
  const seenUrls = new Set<string>();
  for (const r of settled) {
    if (r.status !== "fulfilled") continue;
    for (const item of r.value) {
      if (seenUrls.has(item.sourceUrl)) continue;
      seenUrls.add(item.sourceUrl);
      collected.push(item);
    }
  }
  if (collected.length === 0) {
    throw new Error("All Phys.org science feeds failed");
  }

  return interleaveByDiscipline(collected, limit);
}

function mapArxivPrimaryCategory(catTerm: string, text: string): ScienceDiscipline {
  const c = catTerm.toLowerCase();
  if (c.startsWith("math.") || c === "math-ph") return "math";
  if (c.startsWith("q-bio.")) return "biology";
  if (c === "physics.chem-ph") return "chemistry";
  if (
    c.startsWith("quant-ph") ||
    c.startsWith("physics.") ||
    c.startsWith("cond-mat.") ||
    c.startsWith("hep-") ||
    c.startsWith("astro-ph.")
  ) {
    return "physics";
  }
  return inferScienceDiscipline(text, "physics");
}

/**
 * Fetches recent Physics, Chemistry, Math, and Biology preprints from arXiv Atom API.
 */
export async function fetchArxivScienceStories(
  fetchFn: typeof fetch = fetch,
  limit = 8
): Promise<NormalizedLiveStory[]> {
  const feeds: Array<{ discipline: ScienceDiscipline; query: string }> = [
    { discipline: "physics", query: "cat:quant-ph+OR+cat:physics.gen-ph" },
    { discipline: "chemistry", query: "cat:physics.chem-ph" },
    { discipline: "math", query: "cat:math.CO+OR+cat:math.NT" },
    { discipline: "biology", query: "cat:q-bio.BM+OR+cat:q-bio.NC" },
  ];

  const settled = await Promise.allSettled(
    feeds.map(async (f) => {
      const res = await fetchFn(
        `https://export.arxiv.org/api/query?search_query=${f.query}&sortBy=submittedDate&sortOrder=descending&max_results=2`,
        {
          headers: { Accept: "application/atom+xml, application/xml", "User-Agent": "DearLocalhost/1.0" },
          signal: AbortSignal.timeout(7000),
          cache: "no-store",
        }
      );
      if (!res.ok) throw new Error(`arXiv ${f.discipline} status ${res.status}`);

      const xml = await res.text();
      const entries = extractBlocks(xml, "entry");
      const items: NormalizedLiveStory[] = [];

      for (const entry of entries) {
        const rawId = extractTagText(entry, "id");
        const idMatch = rawId.match(/arxiv\.org\/abs\/([^\s/]+)/i);
        const paperId = idMatch?.[1]?.replace(/v\d+$/i, "") ?? "";
        const title = extractTagText(entry, "title");
        if (!paperId || !title) continue;

        const url = `https://arxiv.org/abs/${paperId}`;
        if (!isSafeHttpUrl(url)) continue;

        const abstract = extractTagText(entry, "summary");
        const summary = (abstract || "Preprint manuscript indexed on arXiv.").slice(0, 260);
        const primaryCatMatch = entry.match(/<arxiv:primary_category[^>]*term=["']([^"']+)["']/i);
        const primaryCat = primaryCatMatch?.[1] ?? "";
        const discipline = primaryCat
          ? mapArxivPrimaryCategory(primaryCat, `${title} ${summary}`)
          : f.discipline;

        const authors = extractAllTagTexts(entry, "name");
        const authorLabel =
          authors.length > 1 ? `${authors[0]} et al.` : authors[0] || "arXiv Preprint";
        const publishedAt =
          extractTagText(entry, "published") ||
          extractTagText(entry, "updated") ||
          new Date().toISOString();

        items.push({
          title,
          summary,
          sourceName: "arXiv",
          sourceUrl: url,
          author: authorLabel,
          category: "Science",
          upvotes: 30,
          repoStats: {
            paperId,
            scienceDiscipline: discipline,
          },
          publishedAt,
          bullets: [
            summary.slice(0, 155),
            `Preprint arXiv:${paperId}${primaryCat ? ` (${primaryCat})` : ""} in ${discipline}.`,
          ],
          bodyText: abstract ? abstract.slice(0, 2200) : summary,
        });
      }
      return items;
    })
  );

  const candidates: NormalizedLiveStory[] = [];
  const seenUrls = new Set<string>();
  for (const r of settled) {
    if (r.status !== "fulfilled") continue;
    for (const item of r.value) {
      if (seenUrls.has(item.sourceUrl)) continue;
      seenUrls.add(item.sourceUrl);
      candidates.push(item);
    }
  }
  if (candidates.length === 0) {
    throw new Error("All arXiv science queries failed");
  }

  return interleaveByDiscipline(candidates, limit);
}

function reconstructOpenAlexAbstract(
  invertedIndex: Record<string, number[]> | null | undefined
): string {
  if (!invertedIndex) return "";
  const words: Array<{ pos: number; word: string }> = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      words.push({ pos, word });
    }
  }
  words.sort((a, b) => a.pos - b.pos);
  return words
    .map((w) => w.word)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function mapOpenAlexFieldToDiscipline(
  fieldId: string | undefined,
  text: string
): ScienceDiscipline {
  if (fieldId?.endsWith("/31")) return "physics";
  if (fieldId?.endsWith("/16")) return "chemistry";
  if (fieldId?.endsWith("/26")) return "math";
  if (fieldId?.endsWith("/13")) return "biology";
  return inferScienceDiscipline(text, "physics");
}

/**
 * Fetches peer-reviewed papers across Physics, Chemistry, Math, and Biology from OpenAlex.
 */
export async function fetchOpenAlexScienceStories(
  fetchFn: typeof fetch = fetch,
  limit = 8
): Promise<NormalizedLiveStory[]> {
  const year = new Date().getUTCFullYear();
  const fieldDefs: Array<{ fieldId: string; discipline: ScienceDiscipline }> = [
    { fieldId: "31", discipline: "physics" },
    { fieldId: "16", discipline: "chemistry" },
    { fieldId: "26", discipline: "math" },
    { fieldId: "13", discipline: "biology" },
  ];

  const settled = await Promise.allSettled(
    fieldDefs.map(async (f) => {
      const url = `https://api.openalex.org/works?filter=has_abstract:true,primary_topic.field.id:${f.fieldId},publication_year:${year}&sort=cited_by_count:desc&per-page=2&select=id,title,publication_date,doi,primary_location,primary_topic,cited_by_count,authorships,abstract_inverted_index`;
      const res = await fetchFn(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": "DearLocalhost/1.0 (mailto:opendevsociety@gmail.com)",
        },
        signal: AbortSignal.timeout(7000),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`OpenAlex ${f.discipline} status ${res.status}`);

      const data = (await res.json()) as {
        results?: Array<{
          id?: string;
          title?: string;
          publication_date?: string;
          doi?: string;
          cited_by_count?: number;
          primary_topic?: {
            display_name?: string;
            field?: { id?: string; display_name?: string };
          };
          primary_location?: {
            landing_page_url?: string;
            source?: { display_name?: string };
          };
          authorships?: Array<{ author?: { display_name?: string } }>;
          abstract_inverted_index?: Record<string, number[]> | null;
        }>;
      };

      const items: NormalizedLiveStory[] = [];
      for (const w of data.results ?? []) {
        const title = w.title ? cleanXmlText(w.title) : "";
        const rawUrl = w.primary_location?.landing_page_url || w.doi || w.id || "";
        if (!title || !rawUrl || !isSafeHttpUrl(rawUrl)) continue;

        const abstract = reconstructOpenAlexAbstract(w.abstract_inverted_index);
        const topicName = w.primary_topic?.display_name;
        const journalName = w.primary_location?.source?.display_name;
        const summary = (
          abstract ||
          `${topicName ? `${topicName} paper` : "Peer-reviewed research"} indexed via OpenAlex.`
        ).slice(0, 260);

        const discipline = mapOpenAlexFieldToDiscipline(
          w.primary_topic?.field?.id,
          `${title} ${topicName ?? ""} ${summary}`
        );
        const citedByCount = Number(w.cited_by_count ?? 0);
        const firstAuthor = w.authorships?.[0]?.author?.display_name;
        const authorLabel =
          firstAuthor && (w.authorships?.length ?? 0) > 1
            ? `${firstAuthor} et al.`
            : firstAuthor || journalName || "OpenAlex Research";

        const publishedAt =
          w.publication_date && !Number.isNaN(new Date(w.publication_date).getTime())
            ? new Date(w.publication_date).toISOString()
            : new Date().toISOString();

        items.push({
          title,
          summary,
          sourceName: "OpenAlex",
          sourceUrl: rawUrl,
          author: authorLabel,
          category: "Science",
          upvotes: Math.max(24, Math.min(220, Math.round(citedByCount / 8) + 24)),
          repoStats: {
            scienceDiscipline: discipline,
            citedByCount,
          },
          publishedAt,
          bullets: [
            summary.slice(0, 155),
            `${journalName ? `${journalName} · ` : ""}${citedByCount.toLocaleString()} citations in OpenAlex (${discipline}).`,
          ],
          bodyText: abstract ? abstract.slice(0, 2200) : summary,
        });
      }
      return items;
    })
  );

  const candidates: NormalizedLiveStory[] = [];
  const seenUrls = new Set<string>();
  for (const r of settled) {
    if (r.status !== "fulfilled") continue;
    for (const item of r.value) {
      if (seenUrls.has(item.sourceUrl)) continue;
      seenUrls.add(item.sourceUrl);
      candidates.push(item);
    }
  }
  if (candidates.length === 0) {
    throw new Error("All OpenAlex discipline queries failed");
  }

  return interleaveByDiscipline(candidates, limit);
}

/**
 * Fetches research articles and scientific dispatches from Nature's RSS feed.
 */
export async function fetchNatureScienceStories(
  fetchFn: typeof fetch = fetch,
  limit = 5
): Promise<NormalizedLiveStory[]> {
  const res = await fetchFn("https://www.nature.com/nature.rss", {
    headers: { Accept: "application/rss+xml, application/xml", "User-Agent": "DearLocalhost/1.0" },
    signal: AbortSignal.timeout(6500),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Nature RSS status ${res.status}`);

  const xml = await res.text();
  const blocks = extractBlocks(xml, "item");
  const out: NormalizedLiveStory[] = [];

  for (const block of blocks) {
    const title = extractTagText(block, "title") || extractTagText(block, "dc:title");
    const link = extractTagText(block, "link") || extractTagText(block, "prism:url");
    if (!title || !link || !isSafeHttpUrl(link)) continue;

    const rawBody =
      extractTagText(block, "description") ||
      extractTagText(block, "content:encoded") ||
      "";
    // Trim Nature's leading "Nature, Published online: ... doi:..." boilerplate if present
    const cleanedBody = rawBody
      .replace(/^Nature,\s*Published online:[^;]+(?:;\s*doi:[^\s]+)?\s*/i, "")
      .trim();
    const doi = extractTagText(block, "prism:doi");
    const summary = (
      cleanedBody && cleanedBody.toLowerCase() !== title.toLowerCase()
        ? cleanedBody
        : `Peer-reviewed research dispatch published in Nature${doi ? ` (${doi})` : ""}.`
    ).slice(0, 260);

    const author = extractTagText(block, "dc:creator") || "Nature Research";
    const dcDate = extractTagText(block, "dc:date");
    const publishedAt =
      dcDate && !Number.isNaN(new Date(dcDate).getTime())
        ? new Date(dcDate).toISOString()
        : new Date().toISOString();

    const discipline = inferScienceDiscipline(`${title} ${summary}`, "biology");

    out.push({
      title,
      summary,
      sourceName: "Nature",
      sourceUrl: link,
      author,
      category: "Science",
      upvotes: 38,
      repoStats: {
        scienceDiscipline: discipline,
      },
      publishedAt,
      bullets: [
        summary.slice(0, 155),
        `Published in Nature${doi ? ` (${doi})` : ""} · ${discipline.charAt(0).toUpperCase() + discipline.slice(1)}.`,
      ],
    });
    if (out.length >= limit) break;
  }

  if (out.length === 0) {
    throw new Error("Nature RSS returned no parseable items");
  }

  return out;
}

/**
 * End of Science sync fetchers.
 */
