import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listStoryComments } from "@/db/repositories/comments";
import { listStories } from "@/db/repositories/stories";
import { resolveReadActorId } from "@/lib/auth-actor";
import { resolveOrSyncStoryBySlug } from "@/lib/live-sync";
import { enrichStoryForReader } from "@/lib/article-reader";
import { CATEGORY_STYLE, SCIENCE_DISCIPLINE_META } from "@/lib/constants";
import { resolveStoryScienceDiscipline } from "@/lib/science-discipline";
import { formatRelativeTime } from "@/lib/utils";
import { StoryReactionBar } from "@/components/stories/StoryReactionBar";
import { StoryImage } from "@/components/feed/StoryImage";
import { CommentThread } from "@/components/forum/CommentThread";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  ExternalLink,
  FileText,
  GitBranch,
  Globe,
  MessageSquare,
  Star,
} from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const story = await resolveOrSyncStoryBySlug(params.slug);
  if (!story) return { title: "Thread Not Found" };
  return { title: story.title, description: story.summary };
}

function formatPublishedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

export default async function StoryPage({ params }: { params: { slug: string } }) {
  const readerId = await resolveReadActorId();
  const story = await resolveOrSyncStoryBySlug(params.slug, readerId);
  if (!story) notFound();

  const [enriched, comments, relatedStories] = await Promise.all([
    enrichStoryForReader(story),
    listStoryComments(story.id),
    listStories({ category: story.category, limit: 6, readerId }),
  ]);

  const related = relatedStories.filter((s) => s.id !== story.id);
  const catStyle = CATEGORY_STYLE[story.category];
  const discipline = resolveStoryScienceDiscipline(story);
  const discMeta = discipline ? SCIENCE_DISCIPLINE_META[discipline] : null;

  const displayAuthor = enriched.author || story.author;
  const displayDate = formatPublishedDate(enriched.publishedTime || story.publishedAt);
  const displayReadMinutes = enriched.readMinutes || story.readMinutes;

  // Curated local body paragraphs (avoiding summary echo & generic boilerplate)
  const storedBodyParagraphs = (story.body || "")
    .split("\n\n")
    .map((p) => p.trim())
    .filter(
      (p) =>
        p.length > 0 &&
        p !== story.summary.trim() &&
        !p.startsWith("Indexed live from ") &&
        !p.startsWith("Bull Case:") &&
        !p.startsWith("Bear Case:") &&
        !p.startsWith("Source:")
    );

  // Use live-extracted article/README/abstract paragraphs first, then stored editorial body
  const articleParagraphs =
    enriched.paragraphs.length > 0
      ? enriched.paragraphs.filter(
          (p) => p.trim().slice(0, 70).toLowerCase() !== story.summary.trim().slice(0, 70).toLowerCase()
        )
      : storedBodyParagraphs;

  const isEditorialCurated =
    story.sourceName === "Open Forum Brief" ||
    story.sourceName === "Market Pulse" ||
    story.sourceName === "Silicon Watch" ||
    story.sourceName === "Founder Wire" ||
    story.sourceName === "GitHub / Dev" ||
    story.sourceName === "Frontier Lab" ||
    story.sourceName === "Product Radar" ||
    story.sourceName === "Fintech Wire" ||
    story.sourceName === "Kyber" ||
    story.sourceName === "Dear Localhost";

  const topicsList = enriched.topics?.length
    ? enriched.topics
    : enriched.paper?.keywords ?? [];

  return (
    <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Top Edition Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Front Page</span>
        </Link>

        <div className="flex items-center gap-2 font-mono text-[11px] text-subtle">
          <span>{enriched.siteName || story.sourceName}</span>
          <span>·</span>
          <span>{story.domain}</span>
          {displayDate && (
            <>
              <span>·</span>
              <span>{displayDate}</span>
            </>
          )}
        </div>
      </div>

      {/* Two-Column Broadsheet Reading Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Main Column: Editorial Dispatch + Discussion */}
        <article className="lg:col-span-8 space-y-6 min-w-0">
          <div className="rounded-lg border border-line border-t-2 border-t-flame bg-surface p-5 sm:p-8 shadow-wire space-y-5">
            {/* Eyebrow Metadata */}
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">
              <span
                className="px-2 py-0.5 rounded font-semibold uppercase tracking-wide"
                style={{ backgroundColor: catStyle.softBg, color: catStyle.accent }}
              >
                {story.category}
              </span>
              {discMeta && (
                <span
                  className="px-2 py-0.5 rounded font-semibold uppercase tracking-wide"
                  style={{ backgroundColor: discMeta.softBg, color: discMeta.accent }}
                >
                  {discMeta.label}
                </span>
              )}
              <span>{story.sourceName}</span>
              <span>·</span>
              <span>{formatRelativeTime(story.publishedAt)}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <BookOpen className="w-3 h-3" />
                {displayReadMinutes} min read
              </span>
            </div>

            {/* Serif Headline */}
            <h1 className="font-serif text-3xl sm:text-[40px] font-medium text-ink leading-[1.11] tracking-[-0.024em]">
              {story.title}
            </h1>

            {/* Lead Standfirst */}
            <p className="max-w-[65ch] text-base sm:text-[17.5px] text-muted leading-[1.58] border-l-2 border-flame pl-4">
              {story.summary}
            </p>

            {/* Author & Source Metrics Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-line">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-surface-2 border border-line flex items-center justify-center font-mono text-[11px] font-bold text-ink shrink-0">
                  {displayAuthor.slice(0, 2).toUpperCase()}
                </span>
                <div className="leading-tight">
                  <div className="text-xs font-semibold text-ink">{displayAuthor}</div>
                  <div className="font-mono text-[10px] text-subtle">
                    via {story.domain}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                {(enriched.github?.stars ?? story.repoStats?.stars) && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-2 border border-line text-ink font-semibold">
                    <Star className="w-3 h-3 text-flame" />
                    {(enriched.github?.stars ?? story.repoStats?.stars ?? 0).toLocaleString()}
                  </span>
                )}
                {story.repoStats?.hnScore && (
                  <span className="px-2.5 py-1 rounded bg-surface-2 border border-line text-ink font-semibold">
                    {story.repoStats.hnScore} HN pts
                  </span>
                )}
                {story.repoStats?.lobstersScore && (
                  <span className="px-2.5 py-1 rounded bg-surface-2 border border-line text-ink font-semibold">
                    {story.repoStats.lobstersScore} Lobsters pts
                  </span>
                )}
                {story.repoStats?.paperId && (
                  <span className="px-2.5 py-1 rounded bg-surface-2 border border-line text-ink font-semibold">
                    arXiv:{story.repoStats.paperId}
                  </span>
                )}
                <a
                  href="#forum"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-2 border border-line text-ink hover:border-flame transition-colors"
                >
                  <MessageSquare className="w-3 h-3 text-flame" />
                  <span>{comments.length} threads</span>
                </a>
              </div>
            </div>

            {/* Genuine Source Visual (only if story has one) */}
            {story.imageUrl && (
              <figure className="space-y-1.5">
                <StoryImage
                  src={story.imageUrl}
                  alt={story.title}
                  className="w-full max-h-[420px] aspect-[16/9]"
                />
                <figcaption className="font-mono text-[10px] text-subtle text-right">
                  Media via {story.domain}
                </figcaption>
              </figure>
            )}

            {/* Real Extracted Article / Paper Abstract / Repo Overview */}
            {articleParagraphs.length > 0 ? (
              <div className="space-y-4 pt-1">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-subtle">
                  {enriched.github
                    ? "Repository README Overview"
                    : enriched.paper
                    ? "Paper Abstract"
                    : enriched.fetchedFromSource
                    ? `Article Preview from ${story.domain}`
                    : "Dispatch Details"}
                </div>

                <div className="max-w-[65ch] space-y-4 text-[15.5px] sm:text-[16.5px] text-ink/90 leading-[1.72]">
                  {articleParagraphs.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>

                {enriched.headings.length > 0 && (
                  <div className="p-4 rounded-md bg-canvas border border-line space-y-2">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-subtle">
                      Sections in Original Piece
                    </div>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-muted">
                      {enriched.headings.map((h, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="font-mono text-[10px] text-flame mt-0.5">·</span>
                          <span className="truncate">{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-md bg-canvas border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-ink">
                    Full text hosted on {story.domain}
                  </div>
                  <p className="text-xs text-muted">
                    Open the primary source directly to read the complete post or documentation.
                  </p>
                </div>
                <a
                  href={story.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-ink text-canvas text-xs font-semibold hover:opacity-90 shrink-0"
                >
                  <span>Read on {story.domain}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {/* Curated Editorial Key Takeaways (only for curated multi-point features) */}
            {isEditorialCurated && story.crispyTake.length >= 3 && (
              <div className="p-4 rounded-md bg-surface-2 border border-line space-y-2">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-subtle">
                  Key Points
                </div>
                <ul className="space-y-1.5 text-sm text-ink">
                  {story.crispyTake.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="font-mono text-xs text-flame font-semibold mt-0.5">
                        0{idx + 1}
                      </span>
                      <span className="leading-relaxed">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Topic Tags / Paper Keywords */}
            {topicsList.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {topicsList.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded bg-surface-2 border border-line font-mono text-[10px] text-muted"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Reactions & Primary CTA Footer */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-line">
              <StoryReactionBar
                storyId={story.id}
                initialCounts={{
                  upvotes: story.upvotes,
                  fireCount: story.fireCount,
                  mindblownCount: story.mindblownCount,
                  bullishCount: story.bullishCount,
                  skepticCount: story.skepticCount,
                }}
                initialReactions={story.myReactions}
                initialBookmarked={story.hasBookmarked}
              />

              <a
                href={story.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-ink text-canvas text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                <span>Open Original ({story.domain})</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Collapsible Nested Forum Discussion */}
          <CommentThread storyId={story.id} initialComments={comments} />
        </article>

        {/* Right Sidebar: Source Dossier + Related Stories */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-[72px]">
          {/* Source Dossier */}
          <section className="rounded-lg border border-line bg-surface p-4 shadow-wire space-y-3.5">
            <div className="flex items-center justify-between border-b border-line pb-2.5">
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink">
                Source Dossier
              </h2>
              <Globe className="w-3.5 h-3.5 text-flame" />
            </div>

            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Source</dt>
                <dd className="font-mono font-medium text-ink text-right">{story.sourceName}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Domain</dt>
                <dd className="font-mono text-ink text-right truncate">{story.domain}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Author</dt>
                <dd className="font-medium text-ink text-right truncate max-w-[180px]">
                  {displayAuthor}
                </dd>
              </div>
              {displayDate && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">Published</dt>
                  <dd className="font-mono text-ink text-right">{displayDate}</dd>
                </div>
              )}

              {enriched.github && (
                <>
                  <div className="pt-2 border-t border-line flex items-center justify-between gap-3">
                    <dt className="text-muted">Stars / Forks</dt>
                    <dd className="font-mono font-semibold text-ink tabular-nums">
                      ★ {enriched.github.stars.toLocaleString()} /{" "}
                      {enriched.github.forks.toLocaleString()}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">Open Issues</dt>
                    <dd className="font-mono text-ink tabular-nums">
                      {enriched.github.openIssues.toLocaleString()}
                    </dd>
                  </div>
                  {enriched.github.language && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-muted">Language</dt>
                      <dd className="font-mono text-ink">{enriched.github.language}</dd>
                    </div>
                  )}
                  {enriched.github.license && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-muted">License</dt>
                      <dd className="font-mono text-ink">{enriched.github.license}</dd>
                    </div>
                  )}
                </>
              )}

              {enriched.paper && (
                <>
                  <div className="pt-2 border-t border-line flex items-center justify-between gap-3">
                    <dt className="text-muted">arXiv ID</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {enriched.paper.arxivId}
                    </dd>
                  </div>
                  {enriched.paper.authors.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <dt className="text-muted">Authors</dt>
                      <dd className="text-[11px] text-ink leading-relaxed">
                        {enriched.paper.authors.join(", ")}
                      </dd>
                    </div>
                  )}
                </>
              )}
            </dl>

            <div className="pt-2 border-t border-line space-y-2">
              <a
                href={story.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-between px-3 py-2 rounded-md border border-line bg-canvas text-xs font-medium text-ink hover:border-line-strong transition-colors"
              >
                <span>Open original link</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-flame" />
              </a>

              {enriched.paper && (
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={enriched.paper.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md border border-line bg-surface-2 text-[11px] font-mono font-semibold text-ink hover:border-flame"
                  >
                    <FileText className="w-3 h-3 text-flame" />
                    <span>arXiv PDF</span>
                  </a>
                  <a
                    href={enriched.paper.arxivUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md border border-line bg-surface-2 text-[11px] font-mono font-semibold text-ink hover:border-flame"
                  >
                    <span>Abstract</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                </div>
              )}

              {enriched.github?.homepage && (
                <a
                  href={enriched.github.homepage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-between px-3 py-2 rounded-md border border-line bg-surface-2 text-xs font-medium text-ink hover:border-line-strong transition-colors"
                >
                  <span>Project Homepage</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}

              {enriched.paper?.githubRepo && (
                <a
                  href={enriched.paper.githubRepo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-between px-3 py-2 rounded-md border border-line bg-surface-2 text-xs font-medium text-ink hover:border-line-strong transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-flame" />
                    <span>Paper Code Repo</span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </section>

          {/* More in Category */}
          {related.length > 0 && (
            <section className="rounded-lg border border-line bg-surface shadow-wire overflow-hidden">
              <div className="px-4 py-3 border-b border-line bg-surface-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-ink">
                More in {story.category}
              </div>
              <div className="divide-y divide-line">
                {related.slice(0, 5).map((item) => (
                  <Link
                    key={item.id}
                    href={`/story/${item.slug}`}
                    className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-canvas transition-colors group"
                  >
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-xs font-semibold text-ink group-hover:text-flame line-clamp-2 leading-snug">
                        {item.title}
                      </h3>
                      <div className="flex items-center gap-2 font-mono text-[10px] text-subtle">
                        <span>{item.sourceName}</span>
                        <span>·</span>
                        <span>{formatRelativeTime(item.publishedAt)}</span>
                        <span>·</span>
                        <span>{item.commentCount} replies</span>
                      </div>
                    </div>

                    {item.imageUrl && (
                      <StoryImage
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-14 h-11 shrink-0"
                      />
                    )}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
