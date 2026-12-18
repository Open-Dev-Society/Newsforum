"use client";
import { memberFetch } from "../auth/MemberProvider";

import React, { useState } from "react";
import Link from "next/link";
import { StoryCover } from "../feed/StoryCover";
import { CATEGORIES, CATEGORY_STYLE } from "@/lib/constants";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { StoryCategory, StoryRecord, WatchlistConfig } from "@/types";
import { Bookmark, MessageSquare, Plus, SlidersHorizontal, Trash2, X } from "lucide-react";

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
    const res = await memberFetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storyId }),
    });
    if (res.ok) {
      setItems((prev) => prev.filter((s) => s.id !== storyId));
    }
  };

  const toggleTopic = (t: StoryCategory) => {
    setTopics((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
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
      const res = await memberFetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topics, keywords }),
      });
      if (res.ok) {
        setWatchlistSavedMsg("Preferences saved.");
        setTimeout(() => setWatchlistSavedMsg(""), 3000);
      }
    } finally {
      setSavingWatchlist(false);
    }
  };

  return (
    <div className="two-col">
      {/* Left: Saved Threads Table */}
      <section className="space-y-3 min-w-0">
        <div className="flex items-center justify-between">
          <h2 className="section-title">
            Reading list <span className="text-sm text-subtle">{items.length}</span>
          </h2>
        </div>

        {items.length === 0 ? (
          <div className="panel px-5 py-16 text-center space-y-4">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-flame-soft text-flame">
              <Bookmark size={26} />
            </span>
            <h3 className="text-xl font-semibold tracking-tight">Your reading list is empty</h3>
            <p className="text-xs text-muted">
              Bookmark a story in the live feed to read it later.
            </p>
            <Link href="/feed" className="primary-button">
              Discover stories
            </Link>
          </div>
        ) : (
          <div className="panel divide-y divide-line shadow-wire overflow-hidden">
            {items.map((story) => (
              <div
                key={story.id}
                className="p-5 flex items-start gap-4 hover:bg-canvas transition-colors"
              >
                <StoryCover story={story} className="hidden w-28 h-20 shrink-0 sm:block" />
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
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
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-line bg-canvas text-[11px] text-ink hover:border-line-strong"
                  >
                    <MessageSquare className="w-3 h-3" />
                    <span>{story.commentCount}</span>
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
      <aside className="min-w-0 panel p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-line pb-2.5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-flame" />
            <h2 className="section-title">My topics</h2>
          </div>
          {watchlistSavedMsg && (
            <span className="text-[11px] text-delta-up font-semibold">{watchlistSavedMsg}</span>
          )}
        </div>

        <div className="space-y-2">
          <span className="text-[13px] font-semibold text-muted">Categories</span>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = topics.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleTopic(cat)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg border text-[13px] font-medium transition-colors",
                    active
                      ? "bg-flame-soft text-flame border-flame/30"
                      : "bg-canvas border-line text-muted hover:text-ink",
                  )}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-[13px] font-semibold text-muted">
            Keywords ({keywords.length}/12)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {keywords.map((kw) => (
              <span
                key={kw}
                className="inline-flex max-w-full [overflow-wrap:anywhere] items-center gap-1 px-2 py-1 rounded bg-surface-2 border border-line text-xs text-ink"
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
              aria-label="Keyword"
              maxLength={32}
              value={kwInput}
              onChange={(e) => setKwInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addKw();
                }
              }}
              placeholder="Add a keyword…"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded border border-line bg-canvas text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-flame"
            />
            <button
              type="button"
              onClick={addKw}
              aria-label="Add keyword"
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
          className="primary-button w-full"
        >
          {savingWatchlist ? "Saving..." : "Save preferences"}
        </button>
      </aside>
    </div>
  );
}
