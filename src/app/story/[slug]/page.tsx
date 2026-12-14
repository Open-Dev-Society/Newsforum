import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getStories, getStoryBySlug, getStoryComments } from "@/db/queries";
import { CATEGORY_STYLE } from "@/lib/constants";
import { getReaderIdFromCookies } from "@/lib/reader";
import { formatRelativeTime } from "@/lib/utils";
import { StoryReactionBar } from "@/components/stories/StoryReactionBar";
import { CommentThread } from "@/components/forum/CommentThread";
import { ArrowLeft, ExternalLink, GitBranch, MessageSquare } from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const story = getStoryBySlug(params.slug);
  if (!story) return { title: "Thread Not Found" };
  return { title: story.title, description: story.summary };
}

export default function StoryPage({ params }: { params: { slug: string } }) {
  const readerId = getReaderIdFromCookies();
  const story = getStoryBySlug(params.slug, readerId);
  if (!story) notFound();

  const comments = getStoryComments(story.id);
  const related = getStories({ category: story.category, limit: 5, readerId }).filter(
    (s) => s.id !== story.id
  );
  const catStyle = CATEGORY_STYLE[story.category];

  return (
    <article className="max-w-[920px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Front Page</span>
        </Link>

        <span className="font-mono text-[11px] text-subtle">
          {story.sourceName} · {story.domain}
        </span>
      </div>

      {/* Main Dispatch & Thread Header */}
      <div className="rounded-lg border border-line border-t-2 border-t-flame bg-surface p-5 sm:p-7 shadow-wire space-y-5">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">
          <span
            className="px-2 py-0.5 rounded font-semibold uppercase tracking-wide"
            style={{ backgroundColor: catStyle.softBg, color: catStyle.accent }}
          >
            {story.category}
          </span>
          <span>by {story.author}</span>
          <span>·</span>
          <span>{formatRelativeTime(story.publishedAt)}</span>
          <span>·</span>
          <span>{story.readMinutes} min read</span>

          {story.repoStats?.stars && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-ink font-semibold">
                <GitBranch className="w-3 h-3" />★ {story.repoStats.stars.toLocaleString()}
                {story.repoStats.language ? ` (${story.repoStats.language})` : ""}
              </span>
            </>
          )}
          {story.repoStats?.hnScore && (
            <>
              <span>·</span>
              <span className="text-ink font-semibold">
                {story.repoStats.hnScore} HN pts
              </span>
            </>
          )}
          {story.repoStats?.lobstersScore && (
            <>
              <span>·</span>
              <span className="text-ink font-semibold">
                {story.repoStats.lobstersScore} Lobsters pts
              </span>
            </>
          )}
          {story.repoStats?.paperId && (
            <>
              <span>·</span>
              <span className="text-ink font-semibold">
                arXiv:{story.repoStats.paperId}
              </span>
            </>
          )}
        </div>

        <h1 className="font-serif text-2xl sm:text-4xl font-medium text-ink leading-[1.14]">
          {story.title}
        </h1>

        <p className="text-base text-muted leading-relaxed">{story.summary}</p>

        {/* Key Facts & Context */}
        {story.crispyTake.length > 0 && (
          <div className="p-4 rounded-md bg-surface-2 border border-line space-y-2">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-subtle">
              Source Highlights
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

        {story.body &&
          story.body
            .split("\n\n")
            .filter(
              (para) =>
                para.trim() &&
                para.trim() !== story.summary.trim() &&
                !para.startsWith("Indexed live from ")
            )
            .map((para, idx) => (
              <p key={idx} className="text-sm sm:text-base text-muted leading-relaxed">
                {para}
              </p>
            ))}

        {(story.bullCase || story.bearCase) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {story.bullCase && (
              <div className="p-3.5 rounded-md border border-emerald-500/25 bg-emerald-500/5 space-y-1">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-delta-up">
                  Builder / Bull Case
                </div>
                <p className="text-xs text-ink leading-relaxed">{story.bullCase}</p>
              </div>
            )}
            {story.bearCase && (
              <div className="p-3.5 rounded-md border border-red-500/25 bg-red-500/5 space-y-1">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-delta-down">
                  Skeptic / Risk Case
                </div>
                <p className="text-xs text-ink leading-relaxed">{story.bearCase}</p>
              </div>
            )}
          </div>
        )}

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

      {/* Related Threads Table */}
      {related.length > 0 && (
        <section className="rounded-lg border border-line bg-surface divide-y divide-line overflow-hidden">
          <div className="px-4 py-2.5 bg-surface-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            More Threads in {story.category}
          </div>
          {related.slice(0, 4).map((item) => (
            <Link
              key={item.id}
              href={`/story/${item.slug}`}
              className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-canvas transition-colors group"
            >
              <div className="min-w-0">
                <h3 className="text-sm font-medium text-ink group-hover:text-flame truncate">
                  {item.title}
                </h3>
                <span className="font-mono text-[11px] text-subtle">
                  {item.sourceName} · {formatRelativeTime(item.publishedAt)}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted shrink-0">
                <MessageSquare className="w-3.5 h-3.5" />
                {item.commentCount}
              </span>
            </Link>
          ))}
        </section>
      )}
    </article>
  );
}
