"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CATEGORIES, CATEGORY_STYLE } from "@/lib/constants";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { StoryCategory, StoryRecord, WatchlistConfig } from "@/types";
import { ArrowUpRight, MessageSquare, Plus, SlidersHorizontal, Trash2, X } from "lucide-react";

export function SavedClient({
  initialItems,
  initialWatchlist,
}: {
  initialItems: StoryRecord[];
  initialWatchlist: WatchlistConfig;
}) {
  const [items, setItems] = useState(initialItems);
  const [topics, setTopics] = useState<StoryCategory[]>(initialWatchlist.topics);
  const [keywords, setKeywords] = useState<string[]>(initialWatchlist.keywords);
  const [kwInput, setKwInput] = useState("");
  const [savingWatchlist, setSavingWatchlist] = useState(false);
  const [watchlistSavedMsg, setWatchlistSavedMsg] = useState("");

  const remove = async (storyId: number) => {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storyId }),
    });
    if (res.status === 401) {
      window.location.href = "/login?next=/saved";
      return;
    }
    if (res.ok) {
      setItems((prev) => prev.filter((s) => s.id !== storyId));
    }
  };

  const toggleTopic = (t: StoryCategory) => {
    setTopics((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    );
  };

  const addKw = () => {
    const clean = kwInput.trim();
    if (clean.length < 2 || keywords.includes(clean)) return;
    setKeywords((prev) => [...prev, clean].slice(0, 12));
    setKwInput("");
  };

  const saveRadar = async () => {
    setSavingWatchlist(true);
    setWatchlistSavedMsg("");
    try {
      const res = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topics, keywords }),
      });
      if (res.status === 401) {
        window.location.href = "/login?next=/saved";
        return;
      }
      if (res.ok) {
        setWatchlistSavedMsg("Preferences saved.");
        setTimeout(() => setWatchlistSavedMsg(""), 3000);
      }
    } finally {
      setSavingWatchlist(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Saved Threads Table */}
      <section className="lg:col-span-8 space-y-3 min-w-0">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-ink">
            Bookmarked Threads ({items.length})
          </h2>
        </div>

        {items.length === 0 ? (
          <div className="rounded-lg border border-line bg-surface p-8 text-center space-y-3">
            <p className="font-serif text-xl text-ink">No saved threads yet.</p>
            <p className="text-xs text-muted">
              Click the bookmark icon on any story in the Front Page to queue it here.
            </p>
            <Link
              href="/"
              className="inline-flex items-center px-3.5 py-1.5 rounded-md bg-ink text-canvas text-xs font-semibold"
            >
              Browse Front Page
            </Link>
          </div>
        ) : (
          <div className="rounded-lg border border-line bg-surface divide-y divide-line shadow-wire overflow-hidden">
            {items.map((story) => (
              <div
                key={story.id}
                className="p-4 flex items-start justify-between gap-4 hover:bg-canvas/70 transition-colors"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                    <span
                      className="px-1.5 py-0.5 rounded font-semibold"
                      style={{
                        backgroundColor: CATEGORY_STYLE[story.category].softBg,
                        color: CATEGORY_STYLE[story.category].accent,
                      }}
                    >
                      {story.category}
                    </span>
                    <span className="text-subtle">{story.sourceName}</span>
                    <span>·</span>
                    <span className="text-subtle">{formatRelativeTime(story.publishedAt)}</span>
                  </div>

                  <Link
                    href={`/story/${story.slug}`}
                    className="block text-base font-semibold text-ink hover:text-flame leading-snug"
                  >
                    {story.title}
                  </Link>

                  <p className="text-xs text-muted line-clamp-2">{story.summary}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/story/${story.slug}#forum`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-line bg-canvas font-mono text-[11px] text-ink hover:border-line-strong"
                  >
                    <MessageSquare className="w-3 h-3" />
                    <span>{story.commentCount}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => remove(story.id)}
                    aria-label="Remove bookmark"
                    className="p-1.5 rounded border border-line text-subtle hover:text-delta-down hover:border-line-strong transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Right: Tracked Topics & Keywords */}
      <aside className="lg:col-span-4 rounded-lg border border-line bg-surface p-4 shadow-wire space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-2.5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-flame" />
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink">
              My Topics Filter
            </h2>
          </div>
          {watchlistSavedMsg && (
            <span className="font-mono text-[11px] text-delta-up font-semibold">
              {watchlistSavedMsg}
            </span>
          )}
        </div>

        <div className="space-y-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-subtle">
            Categories
          </span>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = topics.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleTopic(cat)}
                  className={cn(
                    "px-2.5 py-1 rounded border text-xs font-medium transition-colors",
                    active
                      ? "bg-ink text-canvas border-ink"
                      : "bg-canvas border-line text-muted hover:text-ink"
                  )}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-subtle">
            Keywords ({keywords.length}/12)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {keywords.map((kw) => (
              <span
                key={kw}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-2 border border-line text-xs text-ink"
              >
                {kw}
                <button
                  type="button"
                  onClick={() => setKeywords((prev) => prev.filter((item) => item !== kw))}
                  aria-label={`Remove ${kw}`}
                  className="text-subtle hover:text-delta-down"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="flex gap-1.5 pt-1">
            <input
              type="text"
              value={kwInput}
              onChange={(e) => setKwInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addKw();
                }
              }}
              placeholder="Add keyword..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded border border-line bg-canvas text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
            />
            <button
              type="button"
              onClick={addKw}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-line bg-surface-2 text-xs font-medium text-ink"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={saveRadar}
          disabled={savingWatchlist}
          className="w-full py-2 rounded-md bg-flame text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60"
        >
          {savingWatchlist ? "Saving..." : "Save Topic Rules"}
        </button>
      </aside>
    </div>
  );
}
