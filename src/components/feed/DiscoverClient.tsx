"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CATEGORIES,
  CATEGORY_STYLE,
  LIVE_SOURCES,
  SCIENCE_DISCIPLINES,
  SCIENCE_DISCIPLINE_META,
  STANCE_META,
} from "@/lib/constants";
import { computeStoryHotScore } from "@/lib/ranking";
import { resolveStoryScienceDiscipline } from "@/lib/science-discipline";
import { cn, formatRelativeTime } from "@/lib/utils";
import { cacheStoriesInBrowser } from "@/lib/story-cache";
import type {
  CommentStance,
  MarketSnapshot,
  PollRecord,
  ScienceDiscipline,
  StoryCategory,
  StoryRecord,
  WatchlistConfig,
} from "@/types";
import type { CommentPreview } from "@/db/queries";
import { PulseWindow } from "@/components/feed/PulseWindow";
import { StoryImage } from "@/components/feed/StoryImage";
import { RadarModal } from "@/components/feed/RadarModal";
import { QuickReadModal } from "@/components/stories/QuickReadModal";
import { PollCard } from "@/components/polls/PollCard";
import {
  ArrowUp,
  Bookmark,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  GitBranch,
  LayoutGrid,
  List,
  Mail,
  MessageSquare,
  RefreshCw,
  SlidersHorizontal,
  X,
} from "lucide-react";

type FilterCategory = "All" | "My Topics" | StoryCategory;
type ScienceFilter = "all" | ScienceDiscipline;
type SortMode = "trending" | "latest" | "discussed" | "top";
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
    return `${story.repoStats.hnScore} HN pts${story.repoStats.hnComments ? ` · ${story.repoStats.hnComments} HN replies` : ""}`;
  }
  if (story.repoStats?.lobstersScore) {
    return `${story.repoStats.lobstersScore} Lobsters pts${story.repoStats.lobstersComments ? ` · ${story.repoStats.lobstersComments} replies` : ""}`;
  }
  if (story.repoStats?.paperId) {
    return `${story.repoStats.hfUpvotes ? `▲ ${story.repoStats.hfUpvotes} · ` : ""}arXiv:${story.repoStats.paperId}`;
  }
  if (typeof story.repoStats?.citedByCount === "number" && story.repoStats.citedByCount > 0) {
    return `${story.repoStats.citedByCount.toLocaleString()} citations`;
  }
  if (story.repoStats?.devReactions) {
    return `${story.repoStats.devReactions} DEV reactions`;
  }
  return null;
}

const KNOWN_API_SOURCES = new Set<string>(
  LIVE_SOURCES.map((s) => s.key).filter((k) => k !== "Editorial")
);

const SOURCE_DOT_COLOR: Record<string, string> = Object.fromEntries(
  LIVE_SOURCES.map((s) => [s.key, s.color])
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
  const [stories, setStories] = useState<StoryRecord[]>(initialStories);
  const [, setMarkets] = useState<MarketSnapshot[]>(initialMarkets);
  const [watchlist, setWatchlist] = useState<WatchlistConfig>(initialWatchlist);
  const [category, setCategory] = useState<FilterCategory>("All");
  const [scienceDiscipline, setScienceDiscipline] = useState<ScienceFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("All");
  const [sort, setSort] = useState<SortMode>("trending");
  const [viewMode, setViewMode] = useState<ViewMode>("editorial");
  const [search, setSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(19);
  const [expandedBriefs, setExpandedBriefs] = useState<Set<number>>(new Set());
  const [activeStory, setActiveStory] = useState<StoryRecord | null>(null);
  const [radarOpen, setRadarOpen] = useState(false);

  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(initialLastSyncedAt);
  const [pendingStories, setPendingStories] = useState<StoryRecord[] | null>(null);
  const [pendingNewCount, setPendingNewCount] = useState(0);

  const [email, setEmail] = useState("");
  const [subscribing, setSubscribing] = useState(false);
  const [subscribeMsg, setSubscribeMsg] = useState("");

  const refreshFromServer = useCallback(async () => {
    try {
      const [storiesRes, marketsRes] = await Promise.all([
        fetch("/api/stories?limit=350", { cache: "no-store" }),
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

  useEffect(() => {
    cacheStoriesInBrowser(stories);
  }, [stories]);

  // Quiet real-time sync check every 45s while tab is visible (and on tab focus)
  const modalOpenRef = useRef(false);
  const storiesRef = useRef(stories);
  useEffect(() => {
    modalOpenRef.current = Boolean(activeStory || radarOpen);
  }, [activeStory, radarOpen]);
  useEffect(() => {
    storiesRef.current = stories;
  }, [stories]);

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
          const incomingList = data.stories as StoryRecord[];
          const incomingById = new Map(incomingList.map((s) => [s.id, s]));
          const current = storiesRef.current;
          const currentIds = new Set(current.map((s) => s.id));
          const newItems = incomingList.filter((s) => !currentIds.has(s.id));
          const hasScoreOrMetaUpdate = current.some((old) => {
            const fresh = incomingById.get(old.id);
            return (
              fresh &&
              (fresh.upvotes !== old.upvotes ||
                fresh.commentCount !== old.commentCount ||
                fresh.summary !== old.summary ||
                fresh.imageUrl !== old.imageUrl ||
                fresh.repoStats?.hnScore !== old.repoStats?.hnScore ||
                fresh.repoStats?.hnComments !== old.repoStats?.hnComments)
            );
          });

          if (newItems.length === 0 && !hasScoreOrMetaUpdate) return;

          // Auto-apply live updates when at the top of the feed (or tiny initial list)
          if (
            !modalOpenRef.current &&
            ((typeof window !== "undefined" && window.scrollY < 240) ||
              (isInitial && current.length <= 12))
          ) {
            setStories(incomingList);
            setPendingStories(null);
            setPendingNewCount(0);
            return;
          }

          // Otherwise update existing items' live vote/comment counts in place & notify about new stories
          if (hasScoreOrMetaUpdate) {
            setStories((prev) =>
              prev.map((old) => {
                const fresh = incomingById.get(old.id);
                if (!fresh) return old;
                return {
                  ...old,
                  upvotes: fresh.upvotes,
                  commentCount: fresh.commentCount,
                  summary: fresh.summary,
                  repoStats: fresh.repoStats,
                  imageUrl: fresh.imageUrl,
                };
              })
            );
          }

          if (newItems.length > 0) {
            setPendingStories(incomingList);
            setPendingNewCount(newItems.length);
          }
        }
      } catch {
        // Ignore transient offline errors during background sync.
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        checkLiveUpdates(false);
      }
    };

    const initialTimer = setTimeout(() => checkLiveUpdates(true), 600);
    const interval = setInterval(() => checkLiveUpdates(false), 45_000);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      clearTimeout(initialTimer);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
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
    [watchlist]
  );

  const myTopicStories = useMemo(
    () => stories.filter(matchesWatchlist),
    [stories, matchesWatchlist]
  );

  const scienceDisciplineCounts = useMemo(() => {
    const counts: Record<ScienceDiscipline, number> & { total: number } = {
      total: 0,
      physics: 0,
      chemistry: 0,
      math: 0,
      biology: 0,
    };
    for (const s of stories) {
      if (s.category !== "Science") continue;
      counts.total += 1;
      const disc = resolveStoryScienceDiscipline(s);
      if (disc) counts[disc] += 1;
    }
    return counts;
  }, [stories]);

  const matchesSource = useCallback((s: StoryRecord, src: string) => {
    if (src === "All") return true;
    if (src === "Editorial") return !KNOWN_API_SOURCES.has(s.sourceName);
    return s.sourceName === src;
  }, []);

  const filteredStories = useMemo(() => {
    let base = stories;
    if (category === "My Topics") {
      base = myTopicStories;
    } else if (category !== "All") {
      base = base.filter((s) => s.category === category);
    }

    if (category === "Science" && scienceDiscipline !== "all") {
      base = base.filter((s) => resolveStoryScienceDiscipline(s) === scienceDiscipline);
    }

    if (sourceFilter !== "All") {
      base = base.filter((s) => matchesSource(s, sourceFilter));
    }

    const q = search.trim().toLowerCase();
    if (q) {
      base = base.filter((s) => {
        const disc = resolveStoryScienceDiscipline(s) ?? "";
        return `${s.title} ${s.summary} ${s.sourceName} ${s.domain} ${s.category} ${disc} ${s.author}`
          .toLowerCase()
          .includes(q);
      });
    }

    const nowMs = Date.now();
    return [...base].sort((a, b) => {
      if (sort === "latest") {
        return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
      }
      if (sort === "discussed") {
        return b.commentCount - a.commentCount || b.upvotes - a.upvotes;
      }
      if (sort === "top") {
        return b.upvotes + b.commentCount * 4 - (a.upvotes + a.commentCount * 4);
      }
      const hotB = computeStoryHotScore({
        upvotes: b.upvotes,
        commentCount: b.commentCount,
        publishedAt: b.publishedAt,
        hnComments: b.repoStats?.hnComments,
        nowMs,
      });
      const hotA = computeStoryHotScore({
        upvotes: a.upvotes,
        commentCount: a.commentCount,
        publishedAt: a.publishedAt,
        hnComments: a.repoStats?.hnComments,
        nowMs,
      });
      return hotB - hotA || b.upvotes - a.upvotes;
    });
  }, [
    stories,
    myTopicStories,
    category,
    scienceDiscipline,
    sourceFilter,
    search,
    sort,
    matchesSource,
  ]);

  useEffect(() => {
    setVisibleCount(19);
  }, [category, scienceDiscipline, sourceFilter, search, sort]);

  const countInCategory = useCallback(
    (cat: FilterCategory, disc: ScienceFilter, src: string) => {
      const pool = cat === "My Topics" ? myTopicStories : stories;
      return pool.filter((s) => {
        if (cat !== "All" && cat !== "My Topics" && s.category !== cat) return false;
        if (cat === "Science" && disc !== "all" && resolveStoryScienceDiscipline(s) !== disc) {
          return false;
        }
        return matchesSource(s, src);
      }).length;
    },
    [stories, myTopicStories, matchesSource]
  );

  const selectCategory = (nextCat: FilterCategory) => {
    setCategory(nextCat);
    if (nextCat !== "Science") {
      setScienceDiscipline("all");
    }
    if (sourceFilter !== "All" && countInCategory(nextCat, "all", sourceFilter) === 0) {
      setSourceFilter("All");
    }
  };

  const selectDiscipline = (nextDisc: ScienceFilter) => {
    setCategory("Science");
    setScienceDiscipline(nextDisc);
    if (sourceFilter !== "All" && countInCategory("Science", nextDisc, sourceFilter) === 0) {
      setSourceFilter("All");
    }
  };

  const selectSource = (nextSrc: string) => {
    setSourceFilter(nextSrc);
    if (nextSrc !== "All" && countInCategory(category, scienceDiscipline, nextSrc) === 0) {
      setCategory("All");
      setScienceDiscipline("all");
    }
  };

  const renderDisciplineTag = (story: StoryRecord, compact = false) => {
    if (story.category !== "Science") return null;
    const disc = resolveStoryScienceDiscipline(story);
    if (!disc) return null;
    const meta = SCIENCE_DISCIPLINE_META[disc];
    return (
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          selectDiscipline(category === "Science" && scienceDiscipline === disc ? "all" : disc);
        }}
        title={`Filter Science: ${meta.label}`}
        className={cn(
          "rounded font-semibold transition-opacity hover:opacity-85",
          compact ? "px-1.5 py-0.5 text-[10px]" : "px-1.5 py-0.5 text-[11px]"
        )}
        style={{ backgroundColor: meta.softBg, color: meta.accent }}
      >
        {meta.label}
      </button>
    );
  };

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

  const toggleUpvote = async (e: React.MouseEvent, storyId: number) => {
    e.preventDefault();
    e.stopPropagation();

    setStories((prev) =>
      prev.map((s) => {
        if (s.id !== storyId) return s;
        const already = s.myReactions?.includes("upvote") ?? false;
        return {
          ...s,
          upvotes: Math.max(0, s.upvotes + (already ? -1 : 1)),
          myReactions: already
            ? (s.myReactions ?? []).filter((r) => r !== "upvote")
            : [...(s.myReactions ?? []), "upvote"],
        };
      })
    );

    try {
      const res = await fetch("/api/reactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId, reaction: "upvote" }),
      });
      if (res.status === 401) {
        setStories((prev) =>
          prev.map((s) => {
            if (s.id !== storyId) return s;
            const currently = s.myReactions?.includes("upvote") ?? false;
            return {
              ...s,
              upvotes: Math.max(0, s.upvotes + (currently ? -1 : 1)),
              myReactions: currently
                ? (s.myReactions ?? []).filter((r) => r !== "upvote")
                : [...(s.myReactions ?? []), "upvote"],
            };
          })
        );
        window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
        return;
      }
      if (res.ok) {
        const data = await res.json();
        if (data.counts) {
          setStories((prev) =>
            prev.map((s) =>
              s.id === storyId ? { ...s, upvotes: data.counts.upvotes } : s
            )
          );
        }
      }
    } catch {
      // Keep optimistic toggle if offline.
    }
  };

  const toggleBookmark = async (e: React.MouseEvent, storyId: number) => {
    e.preventDefault();
    e.stopPropagation();

    setStories((prev) =>
      prev.map((s) => (s.id === storyId ? { ...s, hasBookmarked: !s.hasBookmarked } : s))
    );

    try {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId }),
      });
      if (res.status === 401) {
        setStories((prev) =>
          prev.map((s) => (s.id === storyId ? { ...s, hasBookmarked: !s.hasBookmarked } : s))
        );
        window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setStories((prev) =>
          prev.map((s) =>
            s.id === storyId ? { ...s, hasBookmarked: Boolean(data.bookmarked) } : s
          )
        );
      }
    } catch {
      // Keep optimistic bookmark toggle.
    }
  };

  const toggleBrief = (storyId: number) => {
    setExpandedBriefs((prev) => {
      const next = new Set(prev);
      if (next.has(storyId)) next.delete(storyId);
      else next.add(storyId);
      return next;
    });
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribing(true);
    setSubscribeMsg("");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), frequency: "daily" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not subscribe.");
      setSubscribeMsg(data.message || "Subscribed to Daily Dispatch.");
      setEmail("");
    } catch (err: unknown) {
      setSubscribeMsg(err instanceof Error ? err.message : "Subscription failed.");
    } finally {
      setSubscribing(false);
    }
  };

  const showSpotlight = viewMode === "editorial" && filteredStories.length >= 5;
  const lead = filteredStories[0];
  const spotlight = showSpotlight ? filteredStories.slice(1, 4) : [];
  const listStartIdx = showSpotlight ? 4 : 1;
  const rest = filteredStories.slice(listStartIdx, visibleCount);
  const remainingCount = Math.max(0, filteredStories.length - visibleCount);

  const filterTabs: Array<{ key: FilterCategory; label: string }> = [
    { key: "All", label: "All" },
    { key: "My Topics", label: `My Topics (${myTopicStories.length})` },
    ...CATEGORIES.map((c) => ({ key: c as FilterCategory, label: c })),
  ];

  const sortOptions: Array<{ key: SortMode; label: string }> = [
    { key: "trending", label: "Ranked" },
    { key: "latest", label: "Newest" },
    { key: "discussed", label: "Discussed" },
    { key: "top", label: "Top" },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-5">
      {/* Compact Editorial Masthead */}
      <PulseWindow
        stories={stories}
        activeSource={sourceFilter}
        lastSyncedAt={lastSyncedAt}
        excludeLeadId={lead?.id}
        onSelectSource={(src) => selectSource(src)}
      />

      {/* New Stories Banner */}
      {pendingNewCount > 0 && pendingStories && (
        <div className="anim-fade-up flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-flame/40 bg-flame-soft text-xs">
          <div className="flex items-center gap-2 font-medium text-ink">
            <span className="w-2 h-2 rounded-full bg-flame shrink-0" />
            <span>
              <strong>{pendingNewCount}</strong> new{" "}
              {pendingNewCount === 1 ? "story" : "stories"} available
            </span>
          </div>
          <button
            type="button"
            onClick={applyPendingStories}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-flame text-white font-semibold hover:opacity-95 shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Load now</span>
          </button>
        </div>
      )}

      {/* Forum Filter + Search + Sort + View Mode Bar */}
      <section
        id="wire"
        aria-label="Forum thread controls"
        className="scroll-mt-20 flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-line pb-3.5"
      >
        <div className="relative min-w-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-8 sm:pr-0">
            {filterTabs.map((tab) => {
              const active = category === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => selectCategory(tab.key)}
                  className={cn(
                    "shrink-0 px-3 py-1.5 rounded-md text-xs font-medium border transition-all active:scale-[0.98]",
                    active
                      ? "bg-ink text-canvas border-ink font-semibold"
                      : "bg-surface border-line text-muted hover:text-ink hover:border-line-strong"
                  )}
                >
                  {tab.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setRadarOpen(true)}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-dashed border-line-strong text-xs text-muted hover:text-ink transition-colors"
              title="Customize tracked topics and keywords"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Topics</span>
            </button>

            {sourceFilter !== "All" && (
              <button
                type="button"
                onClick={() => setSourceFilter("All")}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-flame-soft border border-flame/30 text-xs font-medium text-flame"
                title="Clear source filter"
              >
                <span>{sourceFilter}</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-canvas to-transparent sm:hidden"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
          <div className="relative w-full sm:w-48 basis-full sm:basis-auto">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter headlines..."
              aria-label="Filter headlines"
              className="w-full px-3 py-1.5 pr-7 rounded-md bg-surface border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-subtle hover:text-ink"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex items-center rounded-md border border-line bg-surface p-0.5">
            {sortOptions.map((opt) => {
              const active = sort === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSort(opt.key)}
                  className={cn(
                    "px-2.5 py-1 rounded text-[11px] font-medium transition-colors",
                    active
                      ? "bg-surface-2 text-ink font-semibold"
                      : "text-muted hover:text-ink"
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Editorial vs Compact View Mode */}
          <div
            className="inline-flex items-center rounded-md border border-line bg-surface p-0.5"
            role="group"
            aria-label="Layout density"
          >
            <button
              type="button"
              onClick={() => setViewMode("editorial")}
              title="Editorial view with story photography"
              className={cn(
                "p-1.5 rounded transition-colors",
                viewMode === "editorial"
                  ? "bg-surface-2 text-ink"
                  : "text-subtle hover:text-ink"
              )}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("compact")}
              title="Compact list view"
              className={cn(
                "p-1.5 rounded transition-colors",
                viewMode === "compact"
                  ? "bg-surface-2 text-ink"
                  : "text-subtle hover:text-ink"
              )}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Science Sub-Discipline Filter Row */}
      {category === "Science" && (
        <div
          role="group"
          aria-label="Science discipline sub-filters"
          className="anim-fade-up flex flex-wrap items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-subtle mr-1">
            Discipline:
          </span>
          <button
            type="button"
            onClick={() => selectDiscipline("all")}
            className={cn(
              "px-2.5 py-1 rounded text-xs font-medium border transition-colors",
              scienceDiscipline === "all"
                ? "bg-ink text-canvas border-ink font-semibold"
                : "bg-canvas border-line text-muted hover:text-ink"
            )}
          >
            All Science{" "}
            <span className="font-mono text-[10px] opacity-75 tabular-nums">
              ({scienceDisciplineCounts.total})
            </span>
          </button>
          {SCIENCE_DISCIPLINES.map((disc) => {
            const active = scienceDiscipline === disc.key;
            const count = scienceDisciplineCounts[disc.key] ?? 0;
            return (
              <button
                key={disc.key}
                type="button"
                onClick={() => selectDiscipline(active ? "all" : disc.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium border transition-colors",
                  active
                    ? "font-semibold"
                    : "bg-canvas border-line text-muted hover:text-ink hover:border-line-strong"
                )}
                style={
                  active
                    ? {
                        backgroundColor: disc.softBg,
                        borderColor: disc.accent,
                        color: disc.accent,
                      }
                    : undefined
                }
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: disc.accent }}
                />
                <span>{disc.label}</span>
                <span className="font-mono text-[10px] opacity-75 tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Two-Column Forum Architecture */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left ~68%: Broadsheet Lead + Spotlight + Ruled Index */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {filteredStories.length === 0 ? (
            <div className="rounded-lg border border-line bg-surface p-8 text-center space-y-3">
              <p className="font-serif text-xl text-ink">No matching threads in this view.</p>
              <p className="text-xs text-muted max-w-md mx-auto">
                {sourceFilter !== "All"
                  ? `No matches under source "${sourceFilter}"${search.trim() ? ` matching "${search.trim()}"` : ""}.`
                  : search.trim()
                  ? `No headlines matched "${search.trim()}" in this view.`
                  : "Reset the topic or source filter, or adjust your headline search query."}
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {sourceFilter !== "All" && (
                  <button
                    type="button"
                    onClick={() => setSourceFilter("All")}
                    className="px-3.5 py-1.5 rounded-md bg-flame text-white text-xs font-semibold"
                  >
                    Clear {sourceFilter} filter
                  </button>
                )}
                {search.trim() && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="px-3.5 py-1.5 rounded-md border border-line bg-surface-2 text-xs text-ink"
                  >
                    Clear search
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    selectCategory("All");
                    setSourceFilter("All");
                    setSearch("");
                  }}
                  className="px-3.5 py-1.5 rounded-md bg-ink text-canvas text-xs font-semibold"
                >
                  Reset View
                </button>
                <button
                  type="button"
                  onClick={() => setRadarOpen(true)}
                  className="px-3.5 py-1.5 rounded-md border border-line bg-surface-2 text-xs text-ink"
                >
                  Edit My Topics
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* #01 Lead Broadsheet Dispatch */}
              {lead && (
                <article className="anim-fade-up rounded-lg border border-line border-t-2 border-t-flame bg-surface p-5 sm:p-7 shadow-wire space-y-4">
                  <div className="flex flex-col md:flex-row md:items-stretch gap-5 sm:gap-6">
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => toggleUpvote(e, lead.id)}
                        aria-label={`Upvote ${lead.title}`}
                        className={cn(
                          "shrink-0 w-12 py-2.5 rounded-md border flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95",
                          lead.myReactions?.includes("upvote")
                            ? "bg-flame-soft border-flame text-flame"
                            : "bg-canvas border-line text-muted hover:border-line-strong hover:text-ink"
                        )}
                      >
                        <ArrowUp className="w-4 h-4" />
                        <span className="font-mono text-xs font-bold tabular-nums">
                          {lead.upvotes}
                        </span>
                      </button>

                      <div className="min-w-0 flex-1 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-flame">
                              #01 LEAD
                            </span>
                            <span
                              className="px-2 py-0.5 rounded text-[11px] font-semibold tracking-wide"
                              style={{
                                backgroundColor: CATEGORY_STYLE[lead.category].softBg,
                                color: CATEGORY_STYLE[lead.category].accent,
                              }}
                            >
                              {lead.category}
                            </span>
                            {renderDisciplineTag(lead)}
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted">
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{
                                  backgroundColor:
                                    SOURCE_DOT_COLOR[lead.sourceName] ?? "#85827A",
                                }}
                              />
                              <span>{lead.sourceName}</span>
                              <span className="text-subtle">·</span>
                              <span className="font-mono text-[11px] text-subtle">{lead.domain}</span>
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => toggleBookmark(e, lead.id)}
                            aria-label="Toggle bookmark"
                            className={cn(
                              "p-1.5 rounded border transition-colors",
                              lead.hasBookmarked
                                ? "border-flame bg-flame-soft text-flame"
                                : "border-line text-subtle hover:text-ink"
                            )}
                          >
                            <Bookmark
                              className={cn("w-3.5 h-3.5", lead.hasBookmarked && "fill-current")}
                            />
                          </button>
                        </div>

                        <h2 className="font-serif text-2xl sm:text-[29px] font-medium text-ink leading-[1.13] tracking-[-0.02em]">
                          <Link
                            href={`/story/${lead.slug}`}
                            className="hover:text-flame transition-colors"
                          >
                            {lead.title}
                          </Link>
                        </h2>

                        <p className="text-sm text-muted leading-relaxed line-clamp-3">
                          {lead.summary}
                        </p>
                      </div>
                    </div>

                    {/* Genuine API Photo (only if story has one) */}
                    {viewMode === "editorial" && lead.imageUrl && (
                      <Link
                        href={`/story/${lead.slug}`}
                        className="block md:w-56 lg:w-64 shrink-0"
                        aria-label={`Read ${lead.title}`}
                      >
                        <StoryImage
                          src={lead.imageUrl}
                          alt={lead.title}
                          className="w-full aspect-[16/10] md:h-full"
                        />
                      </Link>
                    )}
                  </div>

                  {/* Metadata & Actions Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line/70">
                    <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] text-muted">
                      {renderSourceStat(lead) && (
                        <span className="inline-flex items-center gap-1 text-ink font-medium">
                          {lead.repoStats?.stars && <GitBranch className="w-3 h-3" />}
                          {renderSourceStat(lead)}
                        </span>
                      )}
                      <span>·</span>
                      <span>by {lead.author}</span>
                      <span>·</span>
                      <span>{formatRelativeTime(lead.publishedAt)}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveStory(lead)}
                        className="px-2.5 py-1 rounded border border-line bg-canvas text-xs font-medium text-ink hover:border-line-strong transition-colors"
                      >
                        Quick Brief
                      </button>
                      <a
                        href={lead.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-line bg-canvas text-xs font-medium text-muted hover:text-ink transition-colors"
                      >
                        <span>Source</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <Link
                        href={`/story/${lead.slug}#forum`}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-ink text-canvas text-xs font-semibold hover:opacity-90 transition-opacity"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{lead.commentCount} replies</span>
                      </Link>
                    </div>
                  </div>

                  {initialCommentPreviews[lead.id] && (
                    <Link
                      href={`/story/${lead.slug}#forum`}
                      className="block p-3 rounded-md bg-surface-2 border-l-2 border-l-flame hover:border-line-strong transition-colors"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-[11px] font-semibold text-ink">
                          @{initialCommentPreviews[lead.id].authorName}
                        </span>
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded border font-mono text-[10px] font-medium",
                            STANCE_META[initialCommentPreviews[lead.id].stance].badge
                          )}
                        >
                          {initialCommentPreviews[lead.id].stance}
                        </span>
                        <span className="font-mono text-[10px] text-subtle">
                          ▲ {initialCommentPreviews[lead.id].upvotes} · Top thread reply
                        </span>
                      </div>
                      <p className="text-xs text-muted line-clamp-2">
                        “{initialCommentPreviews[lead.id].body}”
                      </p>
                    </Link>
                  )}
                </article>
              )}

              {/* #02-#04 Featured Trio (Editorial Mode) */}
              {spotlight.length > 0 && (
                <section aria-label="Featured dispatches" className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {spotlight.map((story, idx) => {
                    const rank = idx + 2;
                    const upvoted = story.myReactions?.includes("upvote") ?? false;
                    return (
                      <article
                        key={story.id}
                        className="group rounded-lg border border-line bg-surface p-3.5 shadow-wire hover:border-line-strong hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2.5">
                          {story.imageUrl && (
                            <Link href={`/story/${story.slug}`} className="block">
                              <StoryImage
                                src={story.imageUrl}
                                alt={story.title}
                                className="h-28 w-full"
                              />
                            </Link>
                          )}

                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono font-bold text-flame">0{rank}</span>
                              <span
                                className="px-1.5 py-0.5 rounded font-semibold text-[10px]"
                                style={{
                                  backgroundColor: CATEGORY_STYLE[story.category].softBg,
                                  color: CATEGORY_STYLE[story.category].accent,
                                }}
                              >
                                {story.category}
                              </span>
                              {renderDisciplineTag(story, true)}
                            </div>

                            <button
                              type="button"
                              onClick={(e) => toggleBookmark(e, story.id)}
                              aria-label="Toggle bookmark"
                              className={cn(
                                "p-1 rounded text-subtle hover:text-ink transition-colors",
                                story.hasBookmarked && "text-flame"
                              )}
                            >
                              <Bookmark
                                className={cn(
                                  "w-3.5 h-3.5",
                                  story.hasBookmarked && "fill-current"
                                )}
                              />
                            </button>
                          </div>

                          <h3 className="font-serif text-[17px] font-medium text-ink leading-[1.24] tracking-[-0.015em] line-clamp-2">
                            <Link
                              href={`/story/${story.slug}`}
                              className="hover:text-flame transition-colors"
                            >
                              {story.title}
                            </Link>
                          </h3>

                          {!story.imageUrl && (
                            <p className="text-xs text-muted line-clamp-3 leading-relaxed">
                              {story.summary}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-line/70">
                          <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-medium text-muted">
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{
                                backgroundColor:
                                  SOURCE_DOT_COLOR[story.sourceName] ?? "#85827A",
                              }}
                            />
                            <span className="truncate">{story.sourceName}</span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => toggleUpvote(e, story.id)}
                              aria-label={`Upvote ${story.title}`}
                              className={cn(
                                "inline-flex items-center gap-1 px-2 py-0.5 rounded border font-mono text-[10px] font-semibold transition-colors",
                                upvoted
                                  ? "bg-flame-soft border-flame text-flame"
                                  : "bg-canvas border-line text-muted hover:text-ink"
                              )}
                            >
                              <ArrowUp className="w-2.5 h-2.5" />
                              <span className="tabular-nums">{story.upvotes}</span>
                            </button>

                            <Link
                              href={`/story/${story.slug}#forum`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-line bg-canvas font-mono text-[10px] text-muted hover:text-ink"
                            >
                              <MessageSquare className="w-2.5 h-2.5" />
                              <span>{story.commentCount}</span>
                            </Link>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </section>
              )}

              {/* Ranked Ruled Forum Thread Index */}
              {rest.length > 0 && (
                <section
                  aria-label="Ranked forum threads"
                  className="rounded-lg border border-line bg-surface divide-y divide-line shadow-wire overflow-hidden"
                >
                  {rest.map((story, idx) => {
                    const rank = idx + listStartIdx + 1;
                    const upvoted = story.myReactions?.includes("upvote") ?? false;
                    const briefOpen = expandedBriefs.has(story.id);
                    const statText = renderSourceStat(story);
                    const preview = initialCommentPreviews[story.id];

                    return (
                      <article
                        key={story.id}
                        className="p-4 sm:px-5 sm:py-4 hover:bg-canvas/70 transition-colors"
                      >
                        <div className="flex items-start gap-3.5">
                          <div className="shrink-0 flex items-center gap-2.5 pt-0.5">
                            <span className="font-mono text-[11px] text-subtle w-5 text-right tabular-nums">
                              {String(rank).padStart(2, "0")}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => toggleUpvote(e, story.id)}
                              aria-label={`Upvote ${story.title}`}
                              className={cn(
                                "w-11 py-1.5 rounded border flex flex-col items-center justify-center transition-all active:scale-95",
                                upvoted
                                  ? "bg-flame-soft border-flame text-flame"
                                  : "bg-canvas border-line text-muted hover:border-line-strong hover:text-ink"
                              )}
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                              <span className="font-mono text-[11px] font-semibold tabular-nums">
                                {story.upvotes}
                              </span>
                            </button>
                          </div>

                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-[15.5px] font-semibold text-ink leading-[1.36] tracking-[-0.01em]">
                                <Link
                                  href={`/story/${story.slug}`}
                                  className="hover:text-flame transition-colors"
                                >
                                  {story.title}
                                </Link>
                                <a
                                  href={story.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ml-2 font-mono text-[11px] font-normal text-subtle hover:text-ink whitespace-nowrap"
                                >
                                  ({story.domain})
                                </a>
                              </h3>

                              <button
                                type="button"
                                onClick={(e) => toggleBookmark(e, story.id)}
                                aria-label="Toggle bookmark"
                                className={cn(
                                  "shrink-0 p-1 rounded text-subtle hover:text-ink transition-colors",
                                  story.hasBookmarked && "text-flame"
                                )}
                              >
                                <Bookmark
                                  className={cn("w-3.5 h-3.5", story.hasBookmarked && "fill-current")}
                                />
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
                              <span
                                className="px-1.5 py-0.5 rounded text-[11px] font-semibold"
                                style={{
                                  backgroundColor: CATEGORY_STYLE[story.category].softBg,
                                  color: CATEGORY_STYLE[story.category].accent,
                                }}
                              >
                                {story.category}
                              </span>
                              {renderDisciplineTag(story)}

                              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted">
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{
                                    backgroundColor:
                                      SOURCE_DOT_COLOR[story.sourceName] ?? "#85827A",
                                  }}
                                />
                                {story.sourceName}
                              </span>

                              {statText && (
                                <>
                                  <span className="text-line-strong">·</span>
                                  <span className="font-mono text-[11px] text-ink font-medium tabular-nums">
                                    {statText}
                                  </span>
                                </>
                              )}

                              <span className="text-line-strong">·</span>
                              <span className="font-mono text-[11px] text-subtle">
                                {formatRelativeTime(story.publishedAt)}
                              </span>

                              <span className="text-line-strong">·</span>
                              <Link
                                href={`/story/${story.slug}#forum`}
                                className={cn(
                                  "inline-flex items-center gap-1 font-mono text-[11px] font-medium hover:text-flame transition-colors",
                                  story.commentCount > 0 ? "text-ink" : "text-muted"
                                )}
                              >
                                <MessageSquare className="w-3 h-3" />
                                <span>
                                  {story.commentCount > 0
                                    ? `${story.commentCount} ${story.commentCount === 1 ? "reply" : "replies"}`
                                    : "Discuss"}
                                </span>
                              </Link>

                              <button
                                type="button"
                                onClick={() => toggleBrief(story.id)}
                                className="inline-flex items-center gap-0.5 font-mono text-[11px] text-muted hover:text-ink ml-auto"
                              >
                                <span>{briefOpen ? "Hide brief" : "Brief"}</span>
                                {briefOpen ? (
                                  <ChevronUp className="w-3 h-3" />
                                ) : (
                                  <ChevronDown className="w-3 h-3" />
                                )}
                              </button>
                            </div>

                            {preview && !briefOpen && (
                              <Link
                                href={`/story/${story.slug}#forum`}
                                className="flex items-baseline gap-2 pt-1 text-xs text-muted hover:text-ink group"
                              >
                                <span className="font-mono text-[10px] font-semibold text-subtle shrink-0">
                                  [{preview.stance}] @{preview.authorName}:
                                </span>
                                <span className="truncate group-hover:underline">
                                  “{preview.body}”
                                </span>
                              </Link>
                            )}

                            {briefOpen && (
                              <div className="mt-2 p-3 rounded-md bg-surface-2 border border-line space-y-2 text-xs">
                                <p className="text-ink leading-relaxed">{story.summary}</p>
                                {story.crispyTake.length > 0 && (
                                  <ul className="space-y-1 text-muted">
                                    {story.crispyTake.slice(0, 3).map((pt, i) => (
                                      <li key={i} className="flex items-start gap-2">
                                        <span className="font-mono text-[10px] text-flame mt-0.5">
                                          0{i + 1}
                                        </span>
                                        <span>{pt}</span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                <div className="flex items-center justify-between pt-1.5 border-t border-line">
                                  <button
                                    type="button"
                                    onClick={() => setActiveStory(story)}
                                    className="font-mono text-[11px] text-flame hover:underline"
                                  >
                                    Open Reader View →
                                  </button>
                                  <Link
                                    href={`/story/${story.slug}#forum`}
                                    className="font-mono text-[11px] font-semibold text-ink hover:text-flame"
                                  >
                                    Enter Discussion ({story.commentCount}) →
                                  </Link>
                                </div>
                              </div>
                            )}
                          </div>

                          {viewMode === "editorial" && story.imageUrl && (
                            <Link
                              href={`/story/${story.slug}`}
                              className="hidden sm:block w-24 h-16 shrink-0"
                              aria-label={story.title}
                            >
                              <StoryImage
                                src={story.imageUrl}
                                alt={story.title}
                                className="w-full h-full"
                              />
                            </Link>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </section>
              )}

              {remainingCount > 0 && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + 20)}
                    className="px-4 py-2 rounded-md border border-line bg-surface text-xs font-semibold text-ink hover:border-line-strong transition-colors"
                  >
                    Show more threads ({remainingCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right ~32%: Sticky Live Forum Rail */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-[72px]">
          {/* Active Forum Discussions — Visually Distinct Hub Card */}
          <section className="rounded-lg border border-line border-t-2 border-t-flame bg-surface p-4 shadow-wire space-y-3.5">
            <div className="flex items-center justify-between border-b border-line pb-2.5">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink">
                    Active Debates
                  </h2>
                  <span className="px-1.5 py-0.5 rounded bg-flame-soft text-flame font-mono text-[9px] font-semibold uppercase">
                    Voices
                  </span>
                </div>
                <p className="text-[11px] text-muted">Builder &amp; skeptic takes from live threads</p>
              </div>
              <Link
                href="/forum"
                className="font-mono text-[11px] text-flame hover:underline shrink-0"
              >
                All →
              </Link>
            </div>

            {initialHighlights.length === 0 ? (
              <p className="text-xs text-muted py-2">
                No comments posted yet. Open any thread to start the debate.
              </p>
            ) : (
              <div className="space-y-2.5">
                {initialHighlights.slice(0, 5).map((item) => {
                  const borderAccent =
                    item.stance === "Builder"
                      ? "border-l-emerald-500"
                      : item.stance === "Skeptic"
                      ? "border-l-red-500"
                      : item.stance === "Analyst"
                      ? "border-l-flame"
                      : "border-l-line-strong";
                  return (
                    <Link
                      key={item.commentId}
                      href={`/story/${item.storySlug}#forum`}
                      className={cn(
                        "block p-2.5 rounded-md bg-canvas/80 border border-line/70 border-l-2 hover:border-line-strong transition-colors group",
                        borderAccent
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[11px] font-semibold text-ink truncate">
                            @{item.authorName}
                          </span>
                          <span
                            className={cn(
                              "px-1.5 py-0.5 rounded border font-mono text-[9px] font-medium shrink-0",
                              STANCE_META[item.stance].badge
                            )}
                          >
                            {item.stance}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-subtle shrink-0 tabular-nums">
                          ▲ {item.upvotes}
                        </span>
                      </div>
                      <p className="text-xs text-ink/90 line-clamp-2 leading-relaxed">
                        “{item.body}”
                      </p>
                      <p className="text-[11px] font-medium text-muted mt-1.5 truncate group-hover:text-flame">
                        re: {item.storyTitle}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* Live Community Poll */}
          {initialPolls[0] && <PollCard initialPoll={initialPolls[0]} />}

          {/* News Sources Breakdown */}
          <section className="rounded-lg border border-line bg-surface p-4 shadow-wire space-y-3">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink">
                News Sources
              </h2>
              <span className="font-mono text-[10px] text-subtle">Click to filter</span>
            </div>

            <div className="space-y-1">
              {sourceBreakdown.map((src) => {
                const active = sourceFilter === src.key;
                return (
                  <button
                    key={src.key}
                    type="button"
                    onClick={() => setSourceFilter(active ? "All" : src.key)}
                    className={cn(
                      "w-full flex items-center justify-between px-2.5 py-1.5 rounded border text-xs transition-colors",
                      active
                        ? "bg-flame-soft border-flame/40 text-flame font-semibold"
                        : "border-transparent hover:bg-surface-2 text-ink"
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: src.color }}
                      />
                      <span>{src.key}</span>
                    </span>
                    <span
                      className={cn(
                        "font-mono text-[11px] tabular-nums",
                        active ? "text-flame" : "text-muted"
                      )}
                    >
                      {src.count} stories
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Compact Daily Dispatch Subscribe */}
          <section className="rounded-lg border border-line bg-surface-2 p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-ink">
              <Mail className="w-3.5 h-3.5 text-flame" />
              <span>Daily Forum Digest</span>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Top ranked threads and active debates delivered once each morning.
            </p>
            <form onSubmit={handleSubscribe} className="flex gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="flex-1 min-w-0 px-3 py-1.5 rounded-md bg-surface border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
              />
              <button
                type="submit"
                disabled={subscribing}
                className="px-3 py-1.5 rounded-md bg-flame text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60 shrink-0"
              >
                {subscribing ? "..." : "Join"}
              </button>
            </form>
            {subscribeMsg && (
              <p className="font-mono text-[11px] text-delta-up">{subscribeMsg}</p>
            )}
          </section>
        </aside>
      </div>

      <QuickReadModal story={activeStory} onClose={() => setActiveStory(null)} />
      <RadarModal
        isOpen={radarOpen}
        onClose={() => setRadarOpen(false)}
        watchlist={watchlist}
        onSave={setWatchlist}
      />
    </div>
  );
}
