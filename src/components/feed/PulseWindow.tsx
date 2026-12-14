"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { CATEGORIES, LIVE_SOURCES } from "@/lib/constants";
import type { StoryCategory, StoryRecord } from "@/types";
import { cn, formatRelativeTime } from "@/lib/utils";
import { ArrowRight, MessageSquare, Radio } from "lucide-react";

interface PulseWindowProps {
  stories: StoryRecord[];
  activeSource: string;
  lastSyncedAt: string | null;
  onSelectCategory: (cat: StoryCategory) => void;
  onSelectSource: (source: string) => void;
}

export function PulseWindow({
  stories,
  activeSource,
  lastSyncedAt,
  onSelectCategory,
  onSelectSource,
}: PulseWindowProps) {
  const totalThreads = stories.length;
  const totalReplies = stories.reduce((sum, s) => sum + s.commentCount, 0);

  const barStats = useMemo(
    () =>
      CATEGORIES.map((cat) => ({
        cat,
        count: stories.filter((s) => s.category === cat).length,
      })),
    [stories]
  );
  const maxBar = Math.max(1, ...barStats.map((b) => b.count));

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
        .slice(0, 3),
    [stories]
  );

  return (
    <section
      aria-label="Kyber Live Newsroom Header"
      className="pt-2 pb-4 border-b border-line"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Left: Compact Editorial Masthead & Live Source Selector */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-flame-soft text-flame font-semibold">
              <Radio className="w-3 h-3" />
              <span>6 LIVE SOURCES</span>
            </span>
            <span className="text-muted tabular-nums">
              {totalThreads} threads · {totalReplies} replies
            </span>
            {lastSyncedAt && (
              <>
                <span className="text-line-strong">·</span>
                <span className="text-subtle">
                  Synced {formatRelativeTime(lastSyncedAt)}
                </span>
              </>
            )}
          </div>

          <h1 className="font-display font-bold text-3xl sm:text-4xl lg:text-[44px] tracking-[-0.03em] leading-[1.06] text-ink">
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

          <p className="text-sm text-muted max-w-xl leading-relaxed">
            Real-time engineering dispatches, AI research papers, aerospace updates,
            and live capital signals ranked alongside stance-tagged builder debate.
          </p>

          {/* Interactive Live Source Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => onSelectSource("All")}
              className={cn(
                "px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors",
                activeSource === "All"
                  ? "bg-ink text-canvas border-ink font-semibold"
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
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors",
                    active
                      ? "bg-ink text-canvas border-ink font-semibold"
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

        {/* Right: Compact Kyber Signal Frame with Offset Vermilion Layer */}
        <div className="lg:col-span-5 relative pb-2 sm:pr-2">
          <div
            aria-hidden="true"
            className="hidden sm:block absolute inset-0 translate-x-2 translate-y-2 rounded-xl bg-[#D94E28]"
          />

          <div className="relative rounded-xl bg-[#151513] text-[#F6F4EE] border border-black/25 p-4 shadow-sheet overflow-hidden space-y-3.5">
            {/* Subtle Faceted Kyber Crystal Watermark */}
            <svg
              viewBox="0 0 120 140"
              aria-hidden="true"
              className="pointer-events-none absolute -right-4 -top-4 w-32 h-36 opacity-20"
            >
              <polygon
                points="60,8 100,44 90,114 60,134 30,114 20,44"
                fill="#2A2925"
                stroke="#757268"
                strokeWidth="1.2"
              />
              <polygon
                points="60,28 80,56 72,98 60,112 48,98 40,56"
                fill="#D94E28"
                className="anim-kyber-core"
              />
            </svg>

            <div className="relative flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#D94E28] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#D94E28]" />
                </span>
                <span className="font-mono text-[11px] font-semibold tracking-wide text-white">
                  JUST SYNCED
                </span>
              </div>
              <Link
                href="/forum"
                className="inline-flex items-center gap-1 font-mono text-[10px] text-white/75 hover:text-[#D94E28] transition-colors"
              >
                <MessageSquare className="w-3 h-3" />
                <span>Debates</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {/* Latest 3 Synced Headlines */}
            <div className="relative space-y-2">
              {newestDispatches.map((item) => (
                <Link
                  key={item.id}
                  href={`/story/${item.slug}`}
                  className="flex items-center justify-between gap-2.5 group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D94E28] shrink-0" />
                    <span className="text-xs text-white/90 group-hover:text-[#FF8A65] truncate transition-colors">
                      {item.title}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-white/55 shrink-0">
                    {formatRelativeTime(item.publishedAt)}
                  </span>
                </Link>
              ))}
            </div>

            {/* Topic Distribution Mini Equalizer */}
            <div className="relative pt-2 border-t border-white/10 flex items-end justify-between gap-3">
              <div className="font-mono text-[10px] text-white/60 leading-tight shrink-0">
                Topic mix
                <br />
                <span className="text-white/85">Click bar to filter</span>
              </div>

              <div className="flex-1 flex items-end gap-1.5 h-8 max-w-[200px]">
                {barStats.map(({ cat, count }) => {
                  const heightPct = Math.max(22, Math.round((count / maxBar) * 100));
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat);
                        document
                          .getElementById("wire")
                          ?.scrollIntoView({ behavior: "smooth" });
                      }}
                      title={`${cat}: ${count} threads`}
                      className="flex-1 h-full flex flex-col items-center justify-end gap-1 group"
                    >
                      <span
                        className="w-full rounded-sm bg-white/25 group-hover:bg-[#D94E28] transition-colors"
                        style={{ height: `${heightPct}%` }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
