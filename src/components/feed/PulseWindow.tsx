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
  onSelectSource: (source: string) => void;
}

export function PulseWindow({
  stories,
  activeSource,
  lastSyncedAt,
  onSelectSource,
}: PulseWindowProps) {
  const totalThreads = stories.length;
  const totalReplies = stories.reduce((sum, s) => sum + s.commentCount, 0);

  const sourceCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of stories) {
      counts.set(s.sourceName, (counts.get(s.sourceName) ?? 0) + 1);
    }
    return counts;
  }, [stories]);

  const newestDispatches = useMemo(
    () =>
      [...stories]
        .sort(
          (a, b) =>
            new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
        )
        .slice(0, 4),
    [stories]
  );

  const visualDispatch = useMemo(
    () => newestDispatches.find((s) => Boolean(s.imageUrl)) ?? stories.find((s) => Boolean(s.imageUrl)),
    [newestDispatches, stories]
  );

  const wireList = useMemo(
    () =>
      newestDispatches
        .filter((s) => s.id !== visualDispatch?.id)
        .slice(0, 3),
    [newestDispatches, visualDispatch]
  );

  return (
    <section
      aria-label="Kyber Masthead"
      className="pt-2 pb-5 border-b border-line"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Left: Broadsheet Editorial Masthead & Live Source Filter Pills */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] text-muted">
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

          <h1 className="font-display font-bold text-3xl sm:text-4xl lg:text-[46px] tracking-[-0.032em] leading-[1.04] text-ink">
            The tech forum that{" "}
            <span className="relative inline-block font-serif italic font-normal pr-1">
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

          <p className="text-sm sm:text-[15px] text-muted max-w-xl leading-relaxed">
            Live stories from Hacker News, GitHub, Lobsters, Hugging Face Papers,
            Spaceflight News, and DEV, paired with builder &amp; skeptic debate.
          </p>

          {/* Interactive Live Source Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => onSelectSource("All")}
              className={cn(
                "px-3 py-1 rounded-full text-[11px] font-medium border transition-all active:scale-[0.98]",
                activeSource === "All"
                  ? "bg-ink text-canvas border-ink font-semibold shadow-wire"
                  : "bg-surface border-line text-muted hover:text-ink hover:border-line-strong"
              )}
            >
              All Sources ({totalThreads})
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
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all active:scale-[0.98]",
                    active
                      ? "bg-ink text-canvas border-ink font-semibold shadow-wire"
                      : "bg-surface border-line text-muted hover:text-ink hover:border-line-strong"
                  )}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: active ? "#D94E28" : src.color,
                    }}
                  />
                  <span>{src.short}</span>
                  <span className="font-mono text-[10px] opacity-70 tabular-nums">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Authentic Visual Dispatch & Latest Headlines Card */}
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-line bg-surface p-4 shadow-wire space-y-3">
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

            {visualDispatch && visualDispatch.imageUrl && (
              <Link
                href={`/story/${visualDispatch.slug}`}
                className="flex items-center gap-3 group pb-2.5 border-b border-line/70"
              >
                <StoryImage
                  src={visualDispatch.imageUrl}
                  alt={visualDispatch.title}
                  className="w-24 h-16 shrink-0"
                />
                <div className="min-w-0 space-y-1">
                  <div className="font-mono text-[10px] text-subtle">
                    {visualDispatch.sourceName} ·{" "}
                    {formatRelativeTime(visualDispatch.publishedAt)}
                  </div>
                  <p className="font-serif text-sm font-medium text-ink group-hover:text-flame line-clamp-2 leading-snug transition-colors">
                    {visualDispatch.title}
                  </p>
                </div>
              </Link>
            )}

            <div className="space-y-2">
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
