"use client";
import { memberFetch, useMember } from "../auth/MemberProvider";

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
  const { requireLogin } = useMember();
  const [counts, setCounts] = useState({
    ...initialCounts,
    skepticCount: initialCounts.skepticCount ?? 0,
  });
  const [mine, setMine] = useState<Set<ReactionKind>>(new Set(initialReactions));
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [busy, setBusy] = useState<string | null>(null);

  const toggleReaction = async (kind: ReactionKind) => {
    if (busy || !requireLogin()) return;
    setBusy(kind);
    try {
      const res = await memberFetch("/api/reactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId, reaction: kind }),
      });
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
    if (busy || !requireLogin()) return;
    setBusy("bookmark");
    try {
      const res = await memberFetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId }),
      });
      if (res.ok) {
        const data = await res.json();
        setBookmarked(Boolean(data.bookmarked));
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="reaction-strip">
      <button
        type="button"
        aria-pressed={mine.has("upvote")}
        onClick={() => toggleReaction("upvote")}
        className={cn(
          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors",
          mine.has("upvote")
            ? "bg-flame text-white border-flame"
            : "bg-canvas border-line text-ink hover:border-line-strong",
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
            aria-pressed={mine.has("bullish")}
            onClick={() => toggleReaction("bullish")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors",
              mine.has("bullish")
                ? "bg-emerald-500/15 border-emerald-500/40 text-delta-up"
                : "bg-canvas border-line text-muted hover:text-ink",
            )}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Agree ({counts.bullishCount})</span>
          </button>

          <button
            type="button"
            aria-pressed={mine.has("skeptic")}
            onClick={() => toggleReaction("skeptic")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors",
              mine.has("skeptic")
                ? "bg-red-500/15 border-red-500/40 text-delta-down"
                : "bg-canvas border-line text-muted hover:text-ink",
            )}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Skeptical ({counts.skepticCount})</span>
          </button>

          <button
            type="button"
            aria-label={"Fire reaction, " + counts.fireCount}
            aria-pressed={mine.has("fire")}
            onClick={() => toggleReaction("fire")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors",
              mine.has("fire")
                ? "bg-flame-soft border-flame text-flame"
                : "bg-canvas border-line text-muted hover:text-ink",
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
        aria-pressed={bookmarked}
        className={cn(
          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors",
          bookmarked
            ? "bg-flame-soft text-flame border-flame/30"
            : "bg-canvas border-line text-muted hover:text-ink",
        )}
      >
        <Bookmark className={cn("w-3.5 h-3.5", bookmarked && "fill-current")} />
        <span>{bookmarked ? "Saved" : "Save"}</span>
      </button>
    </div>
  );
}
