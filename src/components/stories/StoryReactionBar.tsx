"use client";

import React, { useState } from "react";
import type { ReactionKind } from "@/types";
import { cn } from "@/lib/utils";
import { ArrowUp, Bookmark, CheckCircle2, Flame, ShieldAlert } from "lucide-react";

interface StoryReactionBarProps {
  storyId: number;
  initialCounts: {
    upvotes: number;
    fireCount: number;
    mindblownCount: number;
    bullishCount: number;
    skepticCount?: number;
  };
  initialReactions?: ReactionKind[];
  initialBookmarked?: boolean;
  compact?: boolean;
}

export function StoryReactionBar({
  storyId,
  initialCounts,
  initialReactions = [],
  initialBookmarked = false,
  compact = false,
}: StoryReactionBarProps) {
  const [counts, setCounts] = useState({
    ...initialCounts,
    skepticCount: initialCounts.skepticCount ?? 0,
  });
  const [mine, setMine] = useState<Set<ReactionKind>>(new Set(initialReactions));
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [busy, setBusy] = useState<string | null>(null);

  const toggleReaction = async (kind: ReactionKind) => {
    if (busy) return;
    setBusy(kind);
    try {
      const res = await fetch("/api/reactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId, reaction: kind }),
      });
      if (res.status === 401) {
        window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setCounts(data.counts);
        setMine((prev) => {
          const next = new Set(prev);
          if (data.active) next.add(kind);
          else next.delete(kind);
          return next;
        });
      }
    } finally {
      setBusy(null);
    }
  };

  const toggleBookmark = async () => {
    if (busy) return;
    setBusy("bookmark");
    try {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId }),
      });
      if (res.status === 401) {
        window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setBookmarked(Boolean(data.bookmarked));
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => toggleReaction("upvote")}
        className={cn(
          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border font-mono text-xs font-medium transition-colors",
          mine.has("upvote")
            ? "bg-flame text-white border-flame"
            : "bg-canvas border-line text-ink hover:border-line-strong"
        )}
      >
        <ArrowUp className="w-3.5 h-3.5" />
        <span>Upvote</span>
        <span className="tabular-nums">{counts.upvotes}</span>
      </button>

      {!compact && (
        <>
          <button
            type="button"
            onClick={() => toggleReaction("bullish")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border font-mono text-xs font-medium transition-colors",
              mine.has("bullish")
                ? "bg-emerald-500/15 border-emerald-500/40 text-delta-up"
                : "bg-canvas border-line text-muted hover:text-ink"
            )}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Back ({counts.bullishCount})</span>
          </button>

          <button
            type="button"
            onClick={() => toggleReaction("skeptic")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border font-mono text-xs font-medium transition-colors",
              mine.has("skeptic")
                ? "bg-red-500/15 border-red-500/40 text-delta-down"
                : "bg-canvas border-line text-muted hover:text-ink"
            )}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Question ({counts.skepticCount})</span>
          </button>

          <button
            type="button"
            onClick={() => toggleReaction("fire")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border font-mono text-xs font-medium transition-colors",
              mine.has("fire")
                ? "bg-flame-soft border-flame text-flame"
                : "bg-canvas border-line text-muted hover:text-ink"
            )}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{counts.fireCount}</span>
          </button>
        </>
      )}

      <button
        type="button"
        onClick={toggleBookmark}
        className={cn(
          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border font-mono text-xs font-medium transition-colors",
          bookmarked
            ? "bg-ink text-canvas border-ink"
            : "bg-canvas border-line text-muted hover:text-ink"
        )}
      >
        <Bookmark className={cn("w-3.5 h-3.5", bookmarked && "fill-current")} />
        <span>{bookmarked ? "Saved" : "Save"}</span>
      </button>
    </div>
  );
}
