"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { CATEGORY_STYLE, SCIENCE_DISCIPLINE_META } from "@/lib/constants";
import { resolveStoryScienceDiscipline } from "@/lib/science-discipline";
import { formatRelativeTime } from "@/lib/utils";
import type { StoryRecord } from "@/types";
import { StoryImage } from "@/components/feed/StoryImage";
import { StoryReactionBar } from "@/components/stories/StoryReactionBar";
import { ArrowRight, ExternalLink, GitBranch, MessageSquare, X } from "lucide-react";

interface QuickReadModalProps {
  story: StoryRecord | null;
  onClose: () => void;
}

export function QuickReadModal({ story, onClose }: QuickReadModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (story) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [story, onClose]);

  if (!story) return null;
  const catStyle = CATEGORY_STYLE[story.category];
  const discipline = resolveStoryScienceDiscipline(story);
  const discMeta = discipline ? SCIENCE_DISCIPLINE_META[discipline] : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Thread Brief Reader"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-lg border border-line bg-surface shadow-sheet overflow-hidden max-h-[88vh] flex flex-col"
      >
        <div className="px-5 py-3.5 border-b border-line bg-surface-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span
              className="px-2 py-0.5 rounded font-semibold uppercase"
              style={{ backgroundColor: catStyle.softBg, color: catStyle.accent }}
            >
              {story.category}
            </span>
            {discMeta && (
              <span
                className="px-2 py-0.5 rounded font-semibold uppercase"
                style={{ backgroundColor: discMeta.softBg, color: discMeta.accent }}
              >
                {discMeta.label}
              </span>
            )}
            <span className="text-muted">{story.sourceName}</span>
            <span className="text-subtle">·</span>
            <span className="text-subtle">{formatRelativeTime(story.publishedAt)}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reader"
            className="p-1 rounded hover:bg-canvas text-muted hover:text-ink transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {story.imageUrl && (
            <StoryImage
              src={story.imageUrl}
              alt={story.title}
              className="h-44 w-full"
            />
          )}

          <h2 className="font-serif text-2xl sm:text-3xl text-ink leading-[1.15]">
            {story.title}
          </h2>

          <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted">
            <span>by {story.author}</span>
            <span>·</span>
            <span>{story.domain}</span>
            {story.repoStats?.stars && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-ink font-semibold">
                  <GitBranch className="w-3.5 h-3.5" />★ {story.repoStats.stars.toLocaleString()}
                </span>
              </>
            )}
            {story.repoStats?.hnScore && (
              <>
                <span>·</span>
                <span className="text-ink font-semibold">{story.repoStats.hnScore} HN pts</span>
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
                <span className="text-ink font-semibold">arXiv:{story.repoStats.paperId}</span>
              </>
            )}
            {typeof story.repoStats?.citedByCount === "number" &&
              story.repoStats.citedByCount > 0 && (
                <>
                  <span>·</span>
                  <span className="text-ink font-semibold">
                    {story.repoStats.citedByCount.toLocaleString()} citations
                  </span>
                </>
              )}
          </div>

          <p className="text-sm sm:text-base text-muted leading-relaxed">{story.summary}</p>

          {story.body &&
            story.body
              .split("\n\n")
              .filter(
                (p) =>
                  p.trim() &&
                  p.trim() !== story.summary.trim() &&
                  !p.startsWith("Indexed live from ") &&
                  !p.startsWith("Bull Case:") &&
                  !p.startsWith("Bear Case:") &&
                  !p.startsWith("Source:")
              )
              .slice(0, 3)
              .map((para, i) => (
                <p key={i} className="text-sm text-ink/90 leading-relaxed">
                  {para}
                </p>
              ))}

          <div className="pt-2 border-t border-line">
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
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-line bg-surface-2 flex flex-wrap items-center justify-between gap-2">
          <a
            href={story.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
          >
            <span>Original Source ({story.domain})</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <Link
            href={`/story/${story.slug}#forum`}
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-ink text-canvas text-xs font-semibold hover:opacity-90"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Open Thread ({story.commentCount})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
