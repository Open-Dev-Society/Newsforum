"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CATEGORY_STYLE } from "@/lib/constants";
import { getCachedStoryFromBrowser } from "@/lib/story-cache";
import { formatRelativeTime } from "@/lib/utils";
import { StoryImage } from "@/components/feed/StoryImage";
import type { StoryRecord } from "@/types";
import { ArrowLeft, ArrowUpRight, ExternalLink, MessageSquare } from "lucide-react";

export default function StoryNotFound() {
  const params = useParams<{ slug?: string | string[] }>();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug || "";
  const [checked, setChecked] = useState(false);
  const [cachedStory, setCachedStory] = useState<StoryRecord | null>(null);

  useEffect(() => {
    setCachedStory(getCachedStoryFromBrowser(slug));
    setChecked(true);
  }, [slug]);

  if (!checked) {
    return (
      <div className="max-w-xl mx-auto px-4 py-28 text-center">
        <span className="font-mono text-xs text-muted">Loading thread…</span>
      </div>
    );
  }

  if (!cachedStory) {
    return (
      <div className="max-w-xl mx-auto px-4 py-28 text-center space-y-4">
        <span className="inline-flex px-3 py-1 rounded-full bg-flame-soft text-flame text-xs font-mono font-bold">
          404
        </span>
        <h1 className="font-display text-3xl font-extrabold text-ink">Story not found</h1>
        <p className="text-sm text-muted">
          This Dear Localhost thread or route doesn&apos;t exist anymore.
        </p>
        <Link
          href="/"
          className="inline-flex px-5 py-2.5 rounded-full bg-ink text-surface text-xs font-semibold"
        >
          Back to Dear Localhost
        </Link>
      </div>
    );
  }

  const catStyle = CATEGORY_STYLE[cachedStory.category];
  const bodyParagraphs = (cachedStory.body || "")
    .split("\n\n")
    .map((p) => p.trim())
    .filter(
      (p) =>
        p.length > 0 &&
        p !== cachedStory.summary.trim() &&
        !p.startsWith("Indexed live from ")
    );

  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Front Page</span>
        </Link>
        <div className="flex items-center gap-2 font-mono text-[11px] text-subtle">
          <span>{cachedStory.sourceName}</span>
          <span>·</span>
          <span>{cachedStory.domain}</span>
          <span>·</span>
          <span>{formatRelativeTime(cachedStory.publishedAt)}</span>
        </div>
      </div>

      <article className="rounded-lg border border-line bg-surface p-6 sm:p-8 shadow-wire space-y-6">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span
            className="px-2 py-0.5 rounded font-semibold uppercase tracking-wider"
            style={{ backgroundColor: catStyle.softBg, color: catStyle.badgeText }}
          >
            {cachedStory.category}
          </span>
          <span className="text-muted">Signal {cachedStory.signalScore}</span>
          <span>·</span>
          <span className="text-muted">{cachedStory.readMinutes} min read</span>
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-ink leading-[1.14]">
          {cachedStory.title}
        </h1>

        <p className="text-base sm:text-lg text-muted leading-relaxed">
          {cachedStory.summary}
        </p>

        {cachedStory.imageUrl && (
          <div className="rounded-lg overflow-hidden border border-line bg-canvas">
            <StoryImage
              src={cachedStory.imageUrl}
              alt={cachedStory.title}
              className="w-full max-h-[420px] object-cover"
            />
          </div>
        )}

        {cachedStory.crispyTake.length > 0 && (
          <section className="rounded-lg border border-line bg-canvas p-4 space-y-2.5">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-flame">
              Key Takeaways
            </h2>
            <ul className="space-y-1.5 text-sm text-ink">
              {cachedStory.crispyTake.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2 leading-relaxed">
                  <span className="font-mono text-xs text-flame pt-0.5">0{idx + 1}</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {bodyParagraphs.length > 0 && (
          <div className="space-y-4 text-[15px] text-ink/90 leading-relaxed">
            {bodyParagraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-1.5">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-delta-up">
              Builder Perspective
            </div>
            <p className="text-sm text-ink leading-relaxed">{cachedStory.bullCase}</p>
          </div>
          <div className="rounded-lg border border-red-500/25 bg-red-500/5 p-4 space-y-1.5">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-delta-down">
              Skeptic Counterpoint
            </div>
            <p className="text-sm text-ink leading-relaxed">{cachedStory.bearCase}</p>
          </div>
        </div>

        <div className="pt-4 border-t border-line flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 font-mono text-xs text-muted">
            <span>▲ {cachedStory.upvotes} points</span>
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="w-3.5 h-3.5" />
              {cachedStory.commentCount} replies
            </span>
          </div>
          <a
            href={cachedStory.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-ink text-canvas text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Read Original Source</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </article>
    </div>
  );
}
