"use client";
import { memberFetch, useMember } from "../auth/MemberProvider";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CATEGORY_STYLE, LIVE_SOURCES } from "@/lib/constants";
import { cn, formatRelativeTime } from "@/lib/utils";
import type {
  CommentStance,
  MarketSnapshot,
  PollRecord,
  StoryCategory,
  StoryRecord,
  WatchlistConfig,
} from "@/types";
import type { CommentPreview } from "@/db/queries";

import { TopicRail } from "../publication/TopicRail";
import { CommunityHeader } from "../publication/CommunityHeader";
import { WeeklySignup } from "../publication/Newsletter";
import { StoryCover } from "./StoryCover";
import { Avatar, SourceMark } from "./Marks";
import { MarketPulse } from "@/components/markets/MarketPulse";
import { RadarModal } from "@/components/feed/RadarModal";
import { QuickReadModal } from "@/components/stories/QuickReadModal";
import { PollCard } from "@/components/polls/PollCard";
import {
  ArrowBigUp,
  Bookmark,
  BookOpen,
  Clock3,
  ExternalLink,
  Flame,
  List,
  MessageCircle,
  MessagesSquare,
  PanelsTopLeft,
  RefreshCw,
  SlidersHorizontal,
  X,
  Radio,
} from "lucide-react";

type FilterCategory = "All" | "My Topics" | StoryCategory;
type SortMode = "trending" | "latest" | "discussed";
type ViewMode = "editorial" | "compact";

export interface HighlightItem {
  commentId: number;
  authorName: string;
  authorTag: string;
  stance: CommentStance;
  body: string;
  upvotes: number;
  createdAt: string;
  storyTitle: string;
  storySlug: string;
  category: StoryCategory;
}

interface DiscoverClientProps {
  initialStories: StoryRecord[];
  initialMarkets: MarketSnapshot[];
  initialPolls: PollRecord[];
  initialWatchlist: WatchlistConfig;
  initialHighlights: HighlightItem[];
  initialCommentPreviews: Record<number, CommentPreview>;
  initialLastSyncedAt?: string | null;
}

function renderSourceStat(story: StoryRecord): string | null {
  if (story.repoStats?.stars) {
    const k =
      story.repoStats.stars >= 1000
        ? `${(story.repoStats.stars / 1000).toFixed(1)}k`
        : String(story.repoStats.stars);
    return `★ ${k} stars${story.repoStats.language ? ` · ${story.repoStats.language}` : ""}`;
  }
  if (story.repoStats?.hnScore) {
    const replies = story.repoStats.hnComments;
    return replies == null
      ? null
      : `${replies.toLocaleString("en-US")} ${replies === 1 ? "comment" : "comments"} on HN`;
  }
  if (story.repoStats?.lobstersScore) {
    const replies = story.repoStats.lobstersComments;
    return replies == null
      ? null
      : `${replies.toLocaleString("en-US")} ${replies === 1 ? "reply" : "replies"} on Lobsters`;
  }
  if (story.repoStats?.paperId) {
    return `${story.repoStats.hfUpvotes ? `▲ ${story.repoStats.hfUpvotes} · ` : ""}arXiv:${story.repoStats.paperId}`;
  }
  if (story.repoStats?.devReactions) {
    return `${story.repoStats.devReactions} DEV reactions`;
  }
  return null;
}

const KNOWN_API_SOURCES = new Set<string>(
  LIVE_SOURCES.map((s) => s.key).filter((k) => k !== "Editorial"),
);

export function DiscoverClient({
  initialStories,
  initialMarkets,
  initialPolls,
  initialWatchlist,
  initialHighlights,
  initialCommentPreviews,
  initialLastSyncedAt = null,
}: DiscoverClientProps) {
  const { requireLogin } = useMember();
  const [stories, setStories] = useState<StoryRecord[]>(initialStories);
  const [markets, setMarkets] = useState<MarketSnapshot[]>(initialMarkets);
  const [watchlist, setWatchlist] = useState<WatchlistConfig>(initialWatchlist);
  const [category, setCategory] = useState<FilterCategory>("All");
  const [sourceFilter, setSourceFilter] = useState<string>("All");
  const [sort, setSort] = useState<SortMode>("trending");
  const [viewMode, setViewMode] = useState<ViewMode>("editorial");
  const [search, setSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(19);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeStory, setActiveStory] = useState<StoryRecord | null>(null);
  const [radarOpen, setRadarOpen] = useState(false);

  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(initialLastSyncedAt);
  const [pendingStories, setPendingStories] = useState<StoryRecord[] | null>(null);
  const [pendingNewCount, setPendingNewCount] = useState(0);

  const refreshFromServer = useCallback(async () => {
    try {
      const [storiesRes, marketsRes] = await Promise.all([
        fetch("/api/stories?limit=80", { cache: "no-store" }),
        fetch("/api/markets", { cache: "no-store" }),
      ]);
      if (storiesRes.ok) {
        const data = await storiesRes.json();
        const list = data.items ?? data.stories;
        if (Array.isArray(list)) {
          setStories(list);
          setPendingStories(null);
          setPendingNewCount(0);
        }
      }
      if (marketsRes.ok) {
        const data = await marketsRes.json();
        if (Array.isArray(data.markets)) setMarkets(data.markets);
      }
    } catch {
      // Keep existing state if background refresh fails.
    }
  }, []);

  useEffect(() => {
    const onFeedUpdated = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.stories && Array.isArray(detail.stories)) {
        setStories(detail.stories);
        setPendingStories(null);
        setPendingNewCount(0);
        if (detail.syncedAt) setLastSyncedAt(detail.syncedAt);
        if (Array.isArray(detail.markets)) setMarkets(detail.markets);
        return;
      }
      refreshFromServer();
    };

    window.addEventListener("openforum:feed-updated", onFeedUpdated);
    return () => window.removeEventListener("openforum:feed-updated", onFeedUpdated);
  }, [refreshFromServer]);

  // Quiet background sync check when stale (> 2 min) while tab is visible
  useEffect(() => {
    let cancelled = false;

    const checkLiveUpdates = async (isInitial: boolean) => {
      if (!isInitial && document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/sync?auto=1&includeFeed=1", {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (data.lastSyncedAt) setLastSyncedAt(data.lastSyncedAt);
        if (Array.isArray(data.markets)) setMarkets(data.markets);

        if (Array.isArray(data.stories)) {
          setStories((current) => {
            const currentIds = new Set(current.map((s) => s.id));
            const newItems = (data.stories as StoryRecord[]).filter((s) => !currentIds.has(s.id));
            if (newItems.length === 0) return current;
            if (isInitial && current.length <= 12) {
              return data.stories;
            }
            setPendingStories(data.stories);
            setPendingNewCount(newItems.length);
            return current;
          });
        }
      } catch {
        // Ignore transient offline errors during background sync.
      }
    };

    const initialTimer = setTimeout(() => checkLiveUpdates(true), 1200);
    const interval = setInterval(() => checkLiveUpdates(false), 60_000);

    return () => {
      cancelled = true;
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, []);

  const applyPendingStories = () => {
    if (!pendingStories) return;
    setStories(pendingStories);
    setPendingStories(null);
    setPendingNewCount(0);
  };

  const matchesWatchlist = useCallback(
    (story: StoryRecord) => {
      if (watchlist.topics.includes(story.category)) return true;
      const hay = `${story.title} ${story.summary} ${story.whyItMatters}`.toLowerCase();
      return watchlist.keywords.some((kw) => hay.includes(kw.toLowerCase()));
    },
    [watchlist],
  );

  const myTopicStories = useMemo(
    () => stories.filter(matchesWatchlist),
    [stories, matchesWatchlist],
  );

  const filteredStories = useMemo(() => {
    let base = stories;
    if (category === "My Topics") {
      base = myTopicStories;
    } else if (category !== "All") {
      base = base.filter((s) => s.category === category);
    }

    if (sourceFilter === "Editorial") {
      base = base.filter((s) => !KNOWN_API_SOURCES.has(s.sourceName));
    } else if (sourceFilter !== "All") {
      base = base.filter((s) => s.sourceName === sourceFilter);
    }

    const q = search.trim().toLowerCase();
    if (q) {
      base = base.filter((s) =>
        `${s.title} ${s.summary} ${s.sourceName} ${s.domain} ${s.category} ${s.author}`
          .toLowerCase()
          .includes(q),
      );
    }

    return [...base].sort((a, b) => {
      if (sort === "latest") {
        return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
      }
      if (sort === "discussed") {
        return b.commentCount - a.commentCount || b.upvotes - a.upvotes;
      }
      return b.upvotes + b.commentCount * 4 - (a.upvotes + a.commentCount * 4);
    });
  }, [stories, myTopicStories, category, sourceFilter, search, sort]);

  useEffect(() => {
    setVisibleCount(19);
  }, [category, sourceFilter, search, sort]);

  const sourceBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of stories) {
      const bucket = KNOWN_API_SOURCES.has(s.sourceName) ? s.sourceName : "Editorial";
      map.set(bucket, (map.get(bucket) ?? 0) + 1);
    }
    return LIVE_SOURCES.map((src) => ({
      ...src,
      count: map.get(src.key) ?? 0,
    }));
  }, [stories]);

  async function updateStory(id: number, action: "upvote" | "bookmark") {
    if (busy || !requireLogin()) return;
    setBusy(true);
    setNotice("");
    try {
      const res = await memberFetch(action === "upvote" ? "/api/reactions" : "/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId: id, reaction: "upvote" }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setStories((current) =>
        current.map((story) => {
          if (story.id !== id) return story;
          if (action === "bookmark") return { ...story, hasBookmarked: data.bookmarked };
          const reactions = new Set(story.myReactions);
          if (data.active) reactions.add("upvote");
          else reactions.delete("upvote");
          return { ...story, upvotes: data.counts.upvotes, myReactions: Array.from(reactions) };
        }),
      );
    } catch {
      setNotice("Couldn’t save your change. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sync() {
    setSyncing(true);
    setNotice("");
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      if (!res.ok) throw new Error();
      const detail = await res.json();
      window.dispatchEvent(new CustomEvent("openforum:feed-updated", { detail }));
      setNotice(
        detail.insertedStories ? detail.insertedStories + " new stories added" : "Feed up to date",
      );
    } catch {
      setNotice("Couldn’t refresh the feed. Please try again.");
    } finally {
      setSyncing(false);
    }
  }

  const tabs = [
    ["trending", "Trending", Flame],
    ["latest", "Latest", Clock3],
    ["discussed", "Discussed", MessagesSquare],
  ] as const;
  const filtered = sourceFilter !== "All" || !!search;
  const reset = () => {
    setSourceFilter("All");
    setCategory("All");
    setSearch("");
  };
  const bookmark = (id: number) => updateStory(id, "bookmark");
  const compact = viewMode === "compact";

  return (
    <>
      <CommunityHeader title="Live feed" section="feed">
        <button
          onClick={sync}
          disabled={syncing}
          aria-label="Refresh live feed"
          className="sync-status"
        >
          <span className="size-1.5 rounded-full bg-delta-up" />
          <span suppressHydrationWarning>
            {syncing
              ? "Refreshing…"
              : lastSyncedAt
                ? "Updated " + formatRelativeTime(lastSyncedAt)
                : "Refresh feed"}
          </span>
          <RefreshCw size={13} className={syncing ? "animate-spin" : ""} />
        </button>
        <Link href="/forum" className="archive-link">
          Visit forum
        </Link>
      </CommunityHeader>
      <div className="shell community-layout feed-layout">
        <div id="wire" className="community-main">
          <section aria-label="Live news feed">
            <div className="desk-toolbar">
              <div
                role="group"
                aria-label="Sort stories"
                className="flex h-14 gap-3 sm:h-[60px] sm:gap-6"
              >
                {tabs.map(([key, label, Icon]) => (
                  <button
                    key={key}
                    onClick={() => setSort(key)}
                    aria-pressed={sort === key}
                    className="feed-tab"
                  >
                    <Icon size={17} />
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 text-muted sm:gap-2">
                <button
                  className={cn(
                    "flex h-8 items-center gap-2 rounded-lg px-1 text-[13px] font-medium hover:text-flame sm:border sm:border-line sm:px-3",
                    (filtersOpen || filtered) && "bg-flame-soft text-flame",
                  )}
                  aria-expanded={filtersOpen}
                  aria-label="Filters"
                  onClick={() => setFiltersOpen(!filtersOpen)}
                >
                  <SlidersHorizontal size={15} />
                  <span className="hidden sm:inline">Filters</span>
                </button>
                <button
                  className="icon-btn"
                  aria-label={compact ? "Show images" : "Compact list"}
                  title={compact ? "Show images" : "Compact list"}
                  onClick={() => setViewMode(compact ? "editorial" : "compact")}
                >
                  {compact ? <PanelsTopLeft size={18} /> : <List size={19} />}
                </button>
              </div>
            </div>
            <TopicRail topic={category} onSelect={setCategory} personal />
            {filtersOpen && (
              <div className="feed-filters">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    value={search}
                    aria-label="Filter headlines"
                    placeholder="Filter headlines…"
                    onChange={(e) => setSearch(e.target.value)}
                    className="field flex-1 basis-40"
                  />
                  <select
                    aria-label="Filter by source"
                    className="field"
                    value={sourceFilter}
                    onChange={(e) => setSourceFilter(e.target.value)}
                  >
                    <option value="All">All sources</option>
                    {sourceBreakdown.map((source) => (
                      <option key={source.key} value={source.key}>
                        {source.key} ({source.count})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-between gap-2">
                  <button
                    className="section-link"
                    onClick={() => {
                      if (requireLogin()) setRadarOpen(true);
                    }}
                  >
                    Edit my topics
                  </button>
                  <button className="section-link" onClick={reset}>
                    Reset all filters
                  </button>
                </div>
              </div>
            )}
            {!filtersOpen && filtered && (
              <button
                onClick={() => {
                  setSourceFilter("All");
                  setSearch("");
                }}
                className="choice mb-3 inline-flex max-w-full items-center gap-2 break-all"
              >
                {[sourceFilter, search].filter((v) => v && v !== "All").join(" · ")}
                <X size={14} />
              </button>
            )}
            {notice && (
              <div
                className="flex items-center justify-between bg-flame-soft px-5 py-2 text-sm"
                role="status"
              >
                {notice}
                <button onClick={() => setNotice("")} aria-label="Dismiss">
                  <X size={16} />
                </button>
              </div>
            )}
            {pendingNewCount > 0 && (
              <button
                onClick={applyPendingStories}
                className="w-full bg-flame-soft p-3 text-sm font-semibold text-flame"
              >
                Show {pendingNewCount} new {pendingNewCount === 1 ? "story" : "stories"}
              </button>
            )}
            {filteredStories.length === 0 && (
              <div className="space-y-3 px-4 py-12 text-center">
                <h2 className="text-lg font-semibold">No matching stories</h2>
                <button className="section-link" onClick={reset}>
                  Clear filters
                </button>
              </div>
            )}
            <div className="story-stream">
              {filteredStories.slice(0, visibleCount).map((story, index) => {
                const url = "/story/" + story.slug;
                const up = story.myReactions?.includes("upvote");
                const style = CATEGORY_STYLE[story.category];
                const preview = initialCommentPreviews[story.id];
                const stat = renderSourceStat(story);
                const repo = story.sourceName === "GitHub Trending" && story.title.split(": ")[0];
                const hasSummary = story.summary && !/^Ranked (among|on) /i.test(story.summary);
                return (
                  <React.Fragment key={story.id}>
                    <article
                      className={cn("feed-item", compact ? "compact-item" : "editorial-item")}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="story-meta">
                          <a
                            href={story.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-medium text-muted hover:text-flame"
                            title={"Open " + story.domain}
                          >
                            <SourceMark source={story.sourceName} />
                            {story.sourceName}
                          </a>
                          <span>·</span>
                          <time suppressHydrationWarning dateTime={story.publishedAt}>
                            {formatRelativeTime(story.publishedAt)}
                          </time>
                          <span
                            className="rounded-md px-2 py-0.5 text-[11px] font-medium"
                            style={{ color: style.accent, background: style.softBg }}
                          >
                            {story.category}
                          </span>
                        </div>
                        <h3
                          className={cn(
                            "font-semibold leading-[1.32] tracking-[-.031em]",
                            compact ? "text-base" : "story-heading",
                          )}
                        >
                          <Link href={url} className="hover:text-flame">
                            {repo || story.title}
                          </Link>
                        </h3>
                        {!compact && hasSummary && !preview && (
                          <p className="story-excerpt">{story.summary}</p>
                        )}
                        {!compact && stat && (
                          <p className="source-stat">
                            {!repo && !hasSummary && <>{story.domain} · </>}
                            {stat}
                          </p>
                        )}
                        {!compact && preview && (
                          <Link
                            href={url + "#forum"}
                            className="mt-2 line-clamp-2 text-[13px] text-muted hover:text-ink"
                          >
                            <b>{preview.authorName}</b> · {preview.body}
                          </Link>
                        )}
                      </div>
                      <div className="row-actions">
                        <button
                          aria-label={"Upvote " + story.title}
                          aria-pressed={!!up}
                          onClick={() => updateStory(story.id, "upvote")}
                        >
                          <ArrowBigUp size={18} className={up ? "fill-current" : ""} />
                          {story.upvotes.toLocaleString("en-US")}
                        </button>
                        <Link
                          href={url + "#forum"}
                          aria-label={story.commentCount + " forum replies"}
                        >
                          <MessageCircle size={15} />
                          {story.commentCount}
                        </Link>
                        <button
                          onClick={() => setActiveStory(story)}
                          title="Quick read"
                          aria-label="Quick read"
                        >
                          <BookOpen size={15} />
                          <span>Quick read</span>
                        </button>
                        <button
                          aria-label={story.hasBookmarked ? "Remove bookmark" : "Save story"}
                          aria-pressed={!!story.hasBookmarked}
                          onClick={() => bookmark(story.id)}
                        >
                          <Bookmark
                            size={15}
                            className={story.hasBookmarked ? "fill-current" : ""}
                          />
                        </button>
                        <a
                          href={story.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={"Read on " + story.domain}
                          title={story.domain}
                        >
                          <ExternalLink size={14} />
                        </a>
                      </div>
                      {!compact && (
                        <Link tabIndex={-1} aria-hidden href={url} className="feed-cover">
                          <StoryCover story={story} className="feed-image" />
                        </Link>
                      )}
                    </article>
                    {index === Math.min(compact ? 3 : 1, filteredStories.length) - 1 && (
                      <div className="mobile-letter">
                        <WeeklySignup />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
            {filteredStories.length > visibleCount && (
              <div className="border-t border-line p-4 text-center">
                <button className="more-stories" onClick={() => setVisibleCount((v) => v + 20)}>
                  Show more stories ({filteredStories.length - visibleCount} left)
                </button>
              </div>
            )}
          </section>
        </div>
        <div className="feed-secondary">
          <div className="feed-signup">
            <WeeklySignup />
          </div>
          <aside className="community-side space-y-6">
            <MarketPulse markets={markets} />
            {initialHighlights.length > 0 && (
              <section className="panel px-5 pb-1 xl:px-6">
                <div className="flex h-[60px] items-center justify-between">
                  <h2 className="section-title">
                    <MessagesSquare size={18} className="text-flame" />
                    Forum activity
                  </h2>
                  <Link href="/forum" className="section-link">
                    View all
                  </Link>
                </div>
                {initialHighlights.slice(0, 3).map((h) => (
                  <Link
                    key={h.commentId}
                    href={"/story/" + h.storySlug + "#forum"}
                    className="group block space-y-2 border-t border-line py-4"
                  >
                    <div className="flex items-center gap-2 text-xs">
                      <Avatar name={h.authorName} />
                      <span className="text-[13px] font-semibold">{h.authorName}</span>
                      <span className="ms-auto text-subtle">{formatRelativeTime(h.createdAt)}</span>
                    </div>
                    <p className="line-clamp-2 text-[14px] leading-[1.5] text-ink group-hover:text-flame">
                      {h.body}
                    </p>
                    <p className="line-clamp-1 text-xs text-subtle">On {h.storyTitle}</p>
                  </Link>
                ))}
              </section>
            )}
            {initialPolls[0] && <PollCard initialPoll={initialPolls[0]} />}
            <section className="panel space-y-3 p-5">
              <h2 className="section-title">
                <Radio size={18} className="text-flame" />
                Sources
              </h2>
              {sourceBreakdown.map((source) => (
                <button
                  key={source.key}
                  onClick={() => {
                    setSourceFilter(sourceFilter === source.key ? "All" : source.key);
                    document.getElementById("wire")?.scrollIntoView();
                  }}
                  className="flex w-full items-center gap-2 text-[13px] font-medium hover:text-flame aria-pressed:text-flame"
                  aria-pressed={sourceFilter === source.key}
                >
                  <SourceMark source={source.key} />
                  {source.key}
                  <span className="ms-auto text-xs tabular-nums text-subtle">{source.count}</span>
                </button>
              ))}
            </section>
          </aside>
        </div>
      </div>
      <QuickReadModal
        story={activeStory}
        onClose={() => {
          setActiveStory(null);
          refreshFromServer();
        }}
      />
      <RadarModal
        isOpen={radarOpen}
        onClose={() => setRadarOpen(false)}
        watchlist={watchlist}
        onSave={setWatchlist}
      />
    </>
  );
}
