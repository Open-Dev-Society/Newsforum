"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { LIVE_SOURCES } from "@/lib/constants";
import type { StoryRecord } from "@/types";
import { cn, formatRelativeTime } from "@/lib/utils";
import { StoryImage } from "@/components/feed/StoryImage";
import { ArrowRight, MessageSquare } from "lucide-react";

interface PulseWindowProps {
  stories: StoryRecord[];
  activeSource: string;
  lastSyncedAt: string | null;
  excludeLeadId?: number;
  onSelectSource: (source: string) => void;
}

export function PulseWindow({
  stories,
  activeSource,
  lastSyncedAt,
  excludeLeadId,
  onSelectSource,
}: PulseWindowProps) {
  const totalThreads = stories.length;
  const totalReplies = stories.reduce((sum, s) => sum + s.commentCount, 0);

  const sourceCounts = useMemo(() => {
    const known = new Set<string>(
      LIVE_SOURCES.map((s) => s.key).filter((k) => k !== "Editorial")
    );
    const counts = new Map<string, number>();
    for (const s of stories) {
      const bucket = known.has(s.sourceName) ? s.sourceName : "Editorial";
      counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
    }
    return counts;
  }, [stories]);

  const newestDispatches = useMemo(() => {
    const sorted = [...stories].sort(
      (a, b) =>
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
    const nonLead =
      excludeLeadId !== undefined && sorted.length > 3
        ? sorted.filter((s) => s.id !== excludeLeadId)
        : sorted;
    return nonLead.slice(0, 12);
  }, [stories, excludeLeadId]);

  const visualDispatch = useMemo(
    () =>
      newestDispatches.slice(0, 6).find((s) => Boolean(s.imageUrl)) ??
      newestDispatches[0],
    [newestDispatches]
  );

  const wireList = useMemo(
    () =>
      newestDispatches
        .filter((s) => s.id !== visualDispatch?.id)
        .slice(0, 2),
    [newestDispatches, visualDispatch]
  );

  return (
    <section
      aria-label="Dear Localhost Masthead"
      className="pt-1 pb-4 border-b border-line"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
        {/* Left: Compact Broadsheet Masthead & Monospace Source Chips */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">
            <span className="font-semibold text-flame uppercase tracking-wider">
              Front Page
            </span>
            <span className="text-line-strong">·</span>
            <span className="tabular-nums">
              {totalThreads} stories · {totalReplies} replies
            </span>
            {lastSyncedAt && (
              <>
                <span className="text-line-strong">·</span>
                <span className="text-subtle">
                  Updated {formatRelativeTime(lastSyncedAt)}
                </span>
              </>
            )}
          </div>

          <h1 className="font-display font-bold text-3xl sm:text-[38px] lg:text-[42px] tracking-[-0.03em] leading-[1.04] text-ink">
            The tech forum that{" "}
            <span className="relative inline-block font-serif italic font-normal tracking-[-0.02em] pr-1">
              never sleeps.
              <svg
                viewBox="0 0 260 18"
                fill="none"
                aria-hidden="true"
                className="absolute left-0 -bottom-1.5 w-full h-3 text-[#D94E28]"
                preserveAspectRatio="none"
              >
                <path
                  d="M2 13.5C68 3.5 186 2.5 258 9.5"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          <p className="text-sm text-muted max-w-xl leading-relaxed">
            Live stories from Hacker News, GitHub, Lobsters, HF Papers, Quanta,
            Phys.org, arXiv, OpenAlex, Nature, Spaceflight, and DEV, paired with
            builder &amp; skeptic debate.
          </p>

          {/* Source Filter Strip */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-subtle mr-1">
              Sources:
            </span>
            <button
              type="button"
              onClick={() => onSelectSource("All")}
              className={cn(
                "px-2 py-0.5 rounded text-[11px] font-medium border transition-colors",
                activeSource === "All"
                  ? "bg-flame-soft border-flame/50 text-flame font-semibold"
                  : "bg-surface-2/60 border-line text-muted hover:text-ink hover:border-line-strong"
              )}
            >
              All <span className="font-mono text-[10px] opacity-75 tabular-nums">({totalThreads})</span>
            </button>

            {LIVE_SOURCES.map((src) => {
              const count = sourceCounts.get(src.key) ?? 0;
              const active = activeSource === src.key;
              return (
                <button
                  key={src.key}
                  type="button"
                  onClick={() => onSelectSource(active ? "All" : src.key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium border transition-colors",
                    active
                      ? "bg-flame-soft border-flame/50 text-flame font-semibold"
                      : "bg-surface-2/60 border-line text-muted hover:text-ink hover:border-line-strong"
                  )}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: active ? "var(--accent)" : src.color,
                    }}
                  />
                  <span>{src.short}</span>
                  <span className="font-mono text-[10px] opacity-70 tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Compact Latest Off The Wire Card */}
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-line bg-surface p-3.5 shadow-wire space-y-2.5">
            <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink">
                Latest Off The Wire
              </span>
              <Link
                href="/forum"
                className="inline-flex items-center gap-1 font-mono text-[10px] text-flame hover:underline"
              >
                <MessageSquare className="w-3 h-3" />
                <span>Join debates</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {visualDispatch && (
              <Link
                href={`/story/${visualDispatch.slug}`}
                className="flex items-center gap-3 group pb-2 border-b border-line/70"
              >
                {visualDispatch.imageUrl && (
                  <StoryImage
                    src={visualDispatch.imageUrl}
                    alt={visualDispatch.title}
                    className="w-20 h-14 shrink-0"
                  />
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="font-mono text-[10px] text-subtle">
                    {visualDispatch.sourceName} ·{" "}
                    {formatRelativeTime(visualDispatch.publishedAt)}
                  </div>
                  <p className="font-serif text-[13px] font-medium text-ink group-hover:text-flame line-clamp-2 leading-snug transition-colors">
                    {visualDispatch.title}
                  </p>
                </div>
              </Link>
            )}

            <div className="space-y-1.5">
              {wireList.map((item) => (
                <Link
                  key={item.id}
                  href={`/story/${item.slug}`}
                  className="flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-flame shrink-0" />
                    <span className="text-xs text-ink group-hover:text-flame truncate transition-colors">
                      {item.title}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-subtle shrink-0">
                    {formatRelativeTime(item.publishedAt)}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
