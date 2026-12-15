"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CATEGORY_STYLE } from "@/lib/constants";
import type { MarketSnapshot, StoryRecord } from "@/types";
import { cn, formatPrice, formatRelativeTime } from "@/lib/utils";
import { ArrowUp, ArrowUpRight, MessageSquare, RefreshCw } from "lucide-react";

function MiniSparkline({
  symbol,
  data,
  positive,
}: {
  symbol: string;
  data: number[];
  positive: boolean;
}) {
  if (data.length < 2) return null;
  const w = 120;
  const h = 40;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const coords = data.map((v, i) => {
    const x = Number(((i / (data.length - 1)) * (w - 4) + 2).toFixed(1));
    const y = Number((h - 6 - ((v - min) / range) * (h - 12)).toFixed(1));
    return { x, y };
  });
  const pts = coords.map((p) => `${p.x},${p.y}`).join(" ");
  const last = coords[coords.length - 1];
  const areaPts = `${coords[0].x},${h} ${pts} ${last.x},${h}`;
  const color = positive ? "var(--delta-up)" : "var(--delta-down)";
  const gradId = `spark-grad-${symbol}`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-28 h-10 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={areaPts} fill={`url(#${gradId})`} />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
      <circle cx={last.x} cy={last.y} r="3" fill={color} />
    </svg>
  );
}

export function MarketsClient({
  initialMarkets,
  initialStories,
}: {
  initialMarkets: MarketSnapshot[];
  initialStories: StoryRecord[];
}) {
  const [markets, setMarkets] = useState(initialMarkets);
  const [stories, setStories] = useState(initialStories);
  const [assetFilter, setAssetFilter] = useState<"all" | "crypto" | "equities">("all");
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const fetchLatestMarkets = useCallback(async () => {
    try {
      const res = await fetch("/api/markets", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.markets)) {
        setMarkets(data.markets);
      }
    } catch {
      // Keep existing quotes if background refresh fails.
    }
  }, []);

  useEffect(() => {
    const onFeedUpdated = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (Array.isArray(detail?.markets)) {
        setMarkets(detail.markets);
      } else {
        fetchLatestMarkets();
      }
      if (Array.isArray(detail?.stories)) {
        setStories(
          (detail.stories as StoryRecord[]).filter(
            (s) => s.category === "Markets" || s.category === "Tech" || s.category === "AI"
          )
        );
      }
    };

    window.addEventListener("openforum:feed-updated", onFeedUpdated);

    if (initialMarkets.some((m) => !m.isLive)) {
      fetchLatestMarkets();
    }

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchLatestMarkets();
      }
    }, 60_000);

    return () => {
      window.removeEventListener("openforum:feed-updated", onFeedUpdated);
      clearInterval(interval);
    };
  }, [fetchLatestMarkets, initialMarkets]);

  const syncNow = async () => {
    setSyncing(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        if (data.markets) setMarkets(data.markets);
        if (data.stories) {
          setStories(
            (data.stories as StoryRecord[]).filter(
              (s) => s.category === "Markets" || s.category === "Tech" || s.category === "AI"
            )
          );
        }
        window.dispatchEvent(new CustomEvent("openforum:feed-updated", { detail: data }));
        setStatusMsg(
          `Synced ${data.updatedMarkets ?? 0} live quotes at ${new Date().toLocaleTimeString()}`
        );
      }
    } finally {
      setSyncing(false);
    }
  };

  const visibleMarkets = markets.filter((m) => {
    if (assetFilter === "crypto") return m.kind === "crypto";
    if (assetFilter === "equities") return m.kind !== "crypto";
    return true;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-md border border-line bg-surface p-0.5">
            {(
              [
                { key: "all", label: "All Assets" },
                { key: "crypto", label: "Crypto" },
                { key: "equities", label: "Tech Equities" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setAssetFilter(tab.key)}
                className={cn(
                  "px-2.5 py-1 rounded text-[11px] font-medium transition-colors",
                  assetFilter === tab.key
                    ? "bg-ink text-canvas font-semibold"
                    : "text-muted hover:text-ink"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="font-mono text-xs text-muted">
            {statusMsg || "CoinGecko + Yahoo Finance live feeds"}
          </span>
        </div>

        <button
          type="button"
          onClick={syncNow}
          disabled={syncing}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-ink text-canvas text-xs font-semibold hover:opacity-90 disabled:opacity-60"
        >
          <RefreshCw className={cn("w-3.5 h-3.5 text-flame", syncing && "animate-spin")} />
          <span>{syncing ? "Syncing..." : "Refresh Live Quotes"}</span>
        </button>
      </div>

      {/* Market Quote Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleMarkets.map((m) => {
          const up = m.changePct >= 0;
          const liveLabel =
            m.kind === "crypto" ? "CoinGecko Live" : "Yahoo Finance Live";
          return (
            <div
              key={m.id}
              className="rounded-lg border border-line bg-surface p-4 shadow-wire space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-ink">{m.symbol}</span>
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded font-mono text-[10px] font-medium border",
                        m.isLive
                          ? "border-emerald-500/30 bg-emerald-500/10 text-delta-up"
                          : "border-line bg-surface-2 text-subtle"
                      )}
                    >
                      {m.isLive ? liveLabel : "Snapshot"}
                    </span>
                  </div>
                  <p className="text-xs text-muted mt-0.5">{m.name}</p>
                </div>

                <span
                  className={cn(
                    "font-mono text-xs font-semibold tabular-nums",
                    up ? "text-delta-up" : "text-delta-down"
                  )}
                >
                  {up ? "▲" : "▼"} {Math.abs(m.changePct).toFixed(2)}%
                </span>
              </div>

              <div className="flex items-end justify-between gap-2 pt-1">
                <div>
                  <div className="font-mono text-2xl font-bold text-ink tabular-nums">
                    {formatPrice(m.price)}
                  </div>
                  <div className="font-mono text-[10px] text-subtle mt-0.5">
                    Updated {formatRelativeTime(m.updatedAt)}
                  </div>
                </div>
                <MiniSparkline symbol={m.symbol} data={m.sparkline} positive={up} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Related Market & Infra Threads */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-ink">
          Related Market &amp; Silicon Threads
        </h2>
        <div className="rounded-lg border border-line bg-surface divide-y divide-line shadow-wire overflow-hidden">
          {stories.slice(0, 10).map((story) => (
            <Link
              key={story.id}
              href={`/story/${story.slug}`}
              className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-canvas transition-colors group"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 font-mono text-[10px]">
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
                <h3 className="text-sm font-semibold text-ink group-hover:text-flame truncate">
                  {story.title}
                </h3>
              </div>

              <div className="flex items-center gap-3 font-mono text-xs text-muted shrink-0">
                <span className="inline-flex items-center gap-1">
                  <ArrowUp className="w-3.5 h-3.5" />
                  {story.upvotes}
                </span>
                <span className="inline-flex items-center gap-1 text-ink">
                  <MessageSquare className="w-3.5 h-3.5" />
                  {story.commentCount}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-subtle group-hover:text-flame" />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
