"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CATEGORY_STYLE } from "@/lib/constants";
import type {
  MarketAssetItem,
  MarketOverviewSummary,
  MarketSnapshot,
  StoryRecord,
} from "@/types";
import { cn, formatPrice, formatRelativeTime } from "@/lib/utils";
import { AssetReportModal } from "@/components/markets/AssetReportModal";
import {
  ArrowUp,
  ArrowUpRight,
  BarChart2,
  LayoutGrid,
  List,
  MessageSquare,
  RefreshCw,
  Search,
} from "lucide-react";

function MiniSparkline({
  symbol,
  data,
  positive,
  compact = false,
}: {
  symbol: string;
  data: number[];
  positive: boolean;
  compact?: boolean;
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
  const gradId = `spark-grad-${symbol}-${compact ? "tbl" : "card"}`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={cn("overflow-visible", compact ? "w-20 h-7" : "w-28 h-10")}
      aria-hidden="true"
    >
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
      <circle cx={last.x} cy={last.y} r="2.8" fill={color} />
    </svg>
  );
}

function formatCompactMoney(val: number | null | undefined): string {
  if (typeof val !== "number" || !Number.isFinite(val) || val <= 0) return "—";
  if (val >= 1e12) return `$${(val / 1e12).toFixed(2)}T`;
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(1)}M`;
  return `$${Math.round(val).toLocaleString("en-US")}`;
}

function PctBadge({ val }: { val: number | null | undefined }) {
  if (typeof val !== "number" || !Number.isFinite(val)) {
    return <span className="font-mono text-xs text-subtle">—</span>;
  }
  const up = val >= 0;
  return (
    <span
      className={cn(
        "font-mono text-xs font-semibold tabular-nums",
        up ? "text-delta-up" : "text-delta-down"
      )}
    >
      {up ? "▲" : "▼"} {Math.abs(val).toFixed(2)}%
    </span>
  );
}

export function MarketsClient({
  initialMarkets,
  initialAssets,
  initialOverview,
  initialStories,
}: {
  initialMarkets: MarketSnapshot[];
  initialAssets?: MarketAssetItem[];
  initialOverview?: MarketOverviewSummary;
  initialStories: StoryRecord[];
}) {
  const [assets, setAssets] = useState<MarketAssetItem[]>(() => {
    if (initialAssets && initialAssets.length > 0) return initialAssets;
    return initialMarkets.map((m, idx) => ({
      symbol: m.symbol,
      name: m.name,
      kind: m.kind === "crypto" ? "crypto" : "tech",
      rank: idx + 1,
      price: m.price,
      change24h: m.changePct,
      sparkline: m.sparkline,
      sourceLabel: m.isLive
        ? m.kind === "crypto"
          ? "CoinGecko Live"
          : "Yahoo Finance Live"
        : "Snapshot",
      isLive: m.isLive,
      updatedAt: m.updatedAt,
    }));
  });
  const [overview, setOverview] = useState<MarketOverviewSummary | undefined>(
    initialOverview
  );
  const [stories, setStories] = useState(initialStories);
  const [assetFilter, setAssetFilter] = useState<"all" | "crypto" | "equities">("all");
  const [sortBy, setSortBy] = useState<"rank" | "gainers" | "losers" | "volume">("rank");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [query, setQuery] = useState("");
  const [selectedAsset, setSelectedAsset] = useState<MarketAssetItem | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const fetchLatestMarkets = useCallback(async (forceRefresh = false) => {
    try {
      const res = await fetch(
        `/api/markets?full=1${forceRefresh ? "&refresh=1" : ""}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.assets) && data.assets.length > 0) {
        setAssets(data.assets);
      }
      if (data.overview) {
        setOverview(data.overview);
      }
    } catch {
      // Keep existing quotes if background refresh fails.
    }
  }, []);

  useEffect(() => {
    const onFeedUpdated = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      fetchLatestMarkets(true);
      if (Array.isArray(detail?.stories)) {
        setStories(
          (detail.stories as StoryRecord[]).filter(
            (s) => s.category === "Markets" || s.category === "Tech" || s.category === "AI"
          )
        );
      }
    };

    window.addEventListener("openforum:feed-updated", onFeedUpdated);

    if (assets.some((a) => !a.isLive)) {
      fetchLatestMarkets(true);
    }

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchLatestMarkets(false);
      }
    }, 60_000);

    return () => {
      window.removeEventListener("openforum:feed-updated", onFeedUpdated);
      clearInterval(interval);
    };
  }, [fetchLatestMarkets, assets]);

  const syncNow = async () => {
    setSyncing(true);
    setStatusMsg("");
    try {
      const [syncRes] = await Promise.all([
        fetch("/api/sync", { method: "POST" }),
        fetchLatestMarkets(true),
      ]);
      const data = await syncRes.json();
      if (syncRes.ok) {
        if (data.stories) {
          setStories(
            (data.stories as StoryRecord[]).filter(
              (s) => s.category === "Markets" || s.category === "Tech" || s.category === "AI"
            )
          );
        }
        window.dispatchEvent(new CustomEvent("openforum:feed-updated", { detail: data }));
        setStatusMsg(
          `Updated ${assets.length} live quotes at ${new Date().toLocaleTimeString()}`
        );
      }
    } finally {
      setSyncing(false);
    }
  };

  const cryptoCount = useMemo(
    () => assets.filter((a) => a.kind === "crypto").length,
    [assets]
  );
  const equityCount = useMemo(
    () => assets.filter((a) => a.kind !== "crypto").length,
    [assets]
  );

  const visibleAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = assets.filter((m) => {
      if (assetFilter === "crypto" && m.kind !== "crypto") return false;
      if (assetFilter === "equities" && m.kind === "crypto") return false;
      if (q) {
        return (
          m.symbol.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "gainers") return b.change24h - a.change24h;
      if (sortBy === "losers") return a.change24h - b.change24h;
      if (sortBy === "volume") return (b.volume24h ?? 0) - (a.volume24h ?? 0);
      return (a.rank ?? 999) - (b.rank ?? 999);
    });
  }, [assets, assetFilter, query, sortBy]);

  const spotlightAssets = useMemo(() => assets.slice(0, 6), [assets]);

  return (
    <div className="space-y-8">
      {/* Global Crypto & Market Pulse Summary */}
      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-lg border border-line bg-surface p-3.5 shadow-wire space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
              Top-{overview.cryptoCount} Crypto Cap
            </div>
            <div className="font-mono text-lg sm:text-xl font-bold text-ink tabular-nums">
              {formatCompactMoney(overview.totalCryptoMarketCap)}
            </div>
          </div>
          <div className="rounded-lg border border-line bg-surface p-3.5 shadow-wire space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
              24h Crypto Volume
            </div>
            <div className="font-mono text-lg sm:text-xl font-bold text-ink tabular-nums">
              {formatCompactMoney(overview.totalCryptoVolume24h)}
            </div>
          </div>
          <div className="rounded-lg border border-line bg-surface p-3.5 shadow-wire space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
              BTC Dominance (Top {overview.cryptoCount})
            </div>
            <div className="font-mono text-lg sm:text-xl font-bold text-ink tabular-nums">
              {overview.btcDominancePct !== null ? `${overview.btcDominancePct}%` : "—"}
            </div>
          </div>
          <div className="rounded-lg border border-line bg-surface p-3.5 shadow-wire space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
              24h Market Breadth
            </div>
            <div className="flex items-center gap-2 font-mono text-sm font-bold tabular-nums pt-0.5">
              <span className="text-delta-up">{overview.advancers} Up</span>
              <span className="text-subtle">·</span>
              <span className="text-delta-down">{overview.decliners} Down</span>
            </div>
          </div>
        </div>
      )}

      {/* Spotlight Cards (Click any asset to inspect full chart & report) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink">
            Benchmark Pulse · Click Any Asset for Full Graph &amp; Report
          </h2>
          <span className="font-mono text-[11px] text-muted hidden sm:inline">
            {statusMsg || "CoinGecko + Yahoo Finance live feeds"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {spotlightAssets.map((m) => {
            const up = m.change24h >= 0;
            return (
              <button
                key={`${m.kind}-${m.symbol}`}
                type="button"
                onClick={() => setSelectedAsset(m)}
                className="text-left rounded-lg border border-line bg-surface p-4 shadow-wire hover:border-flame hover:-translate-y-0.5 transition-all space-y-3 group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {m.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={m.image}
                        alt={m.name}
                        className="w-7 h-7 rounded-full border border-line bg-canvas object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-surface-2 border border-line flex items-center justify-center font-mono text-[10px] font-bold text-ink shrink-0">
                        {m.symbol.slice(0, 3)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-ink group-hover:text-flame transition-colors">
                          {m.symbol}
                        </span>
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded font-mono text-[10px] font-medium border",
                            m.isLive
                              ? "border-emerald-500/30 bg-emerald-500/10 text-delta-up"
                              : "border-line bg-surface-2 text-subtle"
                          )}
                        >
                          {m.sourceLabel}
                        </span>
                      </div>
                      <p className="text-xs text-muted mt-0.5 truncate">{m.name}</p>
                    </div>
                  </div>

                  <PctBadge val={m.change24h} />
                </div>

                <div className="flex items-end justify-between gap-2 pt-1">
                  <div>
                    <div className="font-mono text-2xl font-bold text-ink tabular-nums">
                      {formatPrice(m.price)}
                    </div>
                    <div className="font-mono text-[10px] text-subtle mt-0.5 flex items-center gap-1.5">
                      <span>Updated {formatRelativeTime(m.updatedAt)}</span>
                      <span>·</span>
                      <span className="text-flame font-medium">View report →</span>
                    </div>
                  </div>
                  <MiniSparkline symbol={m.symbol} data={m.sparkline} positive={up} />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Full Market Controls */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-md border border-line bg-surface p-0.5">
              {(
                [
                  { key: "all", label: `All Markets (${assets.length})` },
                  { key: "crypto", label: `All Crypto (${cryptoCount})` },
                  { key: "equities", label: `Tech Equities (${equityCount})` },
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

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-subtle absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search BTC, SOL, NVDA..."
                className="pl-8 pr-3 py-1.5 rounded-md border border-line bg-surface text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink w-44 sm:w-52"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Sort markets"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "rank" | "gainers" | "losers" | "volume")
              }
              className="px-2.5 py-1.5 rounded-md border border-line bg-surface font-mono text-xs text-ink focus:outline-none"
            >
              <option value="rank">Rank / Market Cap</option>
              <option value="gainers">Top 24h Gainers</option>
              <option value="losers">Top 24h Decliners</option>
              <option value="volume">Highest 24h Volume</option>
            </select>

            <div className="inline-flex items-center rounded-md border border-line bg-surface p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Ledger table view"
                className={cn(
                  "p-1.5 rounded transition-colors",
                  viewMode === "table" ? "bg-ink text-canvas" : "text-muted hover:text-ink"
                )}
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                aria-label="Grid cards view"
                className={cn(
                  "p-1.5 rounded transition-colors",
                  viewMode === "cards" ? "bg-ink text-canvas" : "text-muted hover:text-ink"
                )}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={syncNow}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-ink text-canvas text-xs font-semibold hover:opacity-90 disabled:opacity-60"
            >
              <RefreshCw
                className={cn("w-3.5 h-3.5 text-flame", syncing && "animate-spin")}
              />
              <span>{syncing ? "Syncing..." : "Refresh Live Quotes"}</span>
            </button>
          </div>
        </div>

        {/* Full Market Ledger Table OR Grid */}
        {viewMode === "table" ? (
          <div className="rounded-lg border border-line bg-surface shadow-wire overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line font-mono text-[10px] uppercase tracking-wider text-subtle bg-canvas/60">
                  <th className="py-2.5 px-3 w-10">#</th>
                  <th className="py-2.5 px-3">Asset</th>
                  <th className="py-2.5 px-3 text-right">Price</th>
                  <th className="py-2.5 px-3 text-right hidden sm:table-cell">1h</th>
                  <th className="py-2.5 px-3 text-right">24h</th>
                  <th className="py-2.5 px-3 text-right hidden md:table-cell">7d</th>
                  <th className="py-2.5 px-3 text-right hidden lg:table-cell">Market Cap</th>
                  <th className="py-2.5 px-3 text-right hidden md:table-cell">24h Volume</th>
                  <th className="py-2.5 px-3 text-right hidden sm:table-cell">7D Trend</th>
                  <th className="py-2.5 px-3 text-right">Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleAssets.map((m, idx) => {
                  const up = m.change24h >= 0;
                  return (
                    <tr
                      key={`${m.kind}-${m.symbol}`}
                      onClick={() => setSelectedAsset(m)}
                      className="hover:bg-canvas/80 cursor-pointer transition-colors group"
                    >
                      <td className="py-3 px-3 font-mono text-xs text-subtle tabular-nums">
                        {m.rank ?? idx + 1}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {m.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={m.image}
                              alt={m.name}
                              className="w-6 h-6 rounded-full border border-line bg-canvas object-cover shrink-0"
                            />
                          ) : (
                            <span className="w-6 h-6 rounded-full bg-surface-2 border border-line flex items-center justify-center font-mono text-[9px] font-bold text-ink shrink-0">
                              {m.symbol.slice(0, 3)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-xs sm:text-sm text-ink group-hover:text-flame transition-colors truncate">
                                {m.name}
                              </span>
                              <span className="font-mono text-[10px] text-subtle">
                                {m.symbol}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs sm:text-sm font-bold text-ink tabular-nums">
                        {formatPrice(m.price)}
                      </td>
                      <td className="py-3 px-3 text-right hidden sm:table-cell">
                        <PctBadge val={m.change1h} />
                      </td>
                      <td className="py-3 px-3 text-right">
                        <PctBadge val={m.change24h} />
                      </td>
                      <td className="py-3 px-3 text-right hidden md:table-cell">
                        <PctBadge val={m.change7d} />
                      </td>
                      <td className="py-3 px-3 text-right hidden lg:table-cell font-mono text-xs text-ink tabular-nums">
                        {m.marketCap
                          ? formatCompactMoney(m.marketCap)
                          : m.fiftyTwoWeekHigh
                            ? `52W ${formatPrice(m.fiftyTwoWeekHigh)}`
                            : formatPrice(m.high24h ?? m.price)}
                      </td>
                      <td className="py-3 px-3 text-right hidden md:table-cell font-mono text-xs text-muted tabular-nums">
                        {formatCompactMoney(m.volume24h)}
                      </td>
                      <td className="py-3 px-3 hidden sm:table-cell">
                        <div className="flex justify-end">
                          <MiniSparkline
                            symbol={m.symbol}
                            data={m.sparkline}
                            positive={up}
                            compact
                          />
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded border border-line bg-canvas font-mono text-[10px] font-semibold text-ink group-hover:border-flame group-hover:text-flame transition-colors">
                          <BarChart2 className="w-3 h-3" />
                          <span className="hidden sm:inline">Graph</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {visibleAssets.length === 0 && (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-xs text-muted">
                      No assets match &ldquo;{query}&rdquo;.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleAssets.map((m) => {
              const up = m.change24h >= 0;
              return (
                <button
                  key={`${m.kind}-${m.symbol}`}
                  type="button"
                  onClick={() => setSelectedAsset(m)}
                  className="text-left rounded-lg border border-line bg-surface p-4 shadow-wire hover:border-flame transition-colors space-y-3 group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {m.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.image}
                          alt={m.name}
                          className="w-6 h-6 rounded-full border border-line bg-canvas object-cover shrink-0"
                        />
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-ink group-hover:text-flame">
                            {m.symbol}
                          </span>
                          <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-medium border border-emerald-500/30 bg-emerald-500/10 text-delta-up">
                            {m.sourceLabel}
                          </span>
                        </div>
                        <p className="text-xs text-muted mt-0.5">{m.name}</p>
                      </div>
                    </div>

                    <PctBadge val={m.change24h} />
                  </div>

                  <div className="flex items-end justify-between gap-2 pt-1">
                    <div>
                      <div className="font-mono text-xl font-bold text-ink tabular-nums">
                        {formatPrice(m.price)}
                      </div>
                      <div className="font-mono text-[10px] text-subtle mt-0.5">
                        {m.marketCap
                          ? `MCap ${formatCompactMoney(m.marketCap)}`
                          : m.volume24h
                            ? `Vol ${formatCompactMoney(m.volume24h)}`
                            : `Updated ${formatRelativeTime(m.updatedAt)}`}{" "}
                        · View graph →
                      </div>
                    </div>
                    <MiniSparkline symbol={m.symbol} data={m.sparkline} positive={up} />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Related Market & Infra Threads */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-ink">
          Related Market &amp; Silicon Threads
        </h2>
        <div className="rounded-lg border border-line bg-surface divide-y divide-line shadow-wire overflow-hidden">
          {stories.slice(0, 12).map((s) => (
            <Link
              key={s.id}
              href={`/story/${s.slug}`}
              className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-canvas transition-colors group"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 font-mono text-[10px]">
                  <span
                    className="px-1.5 py-0.5 rounded font-semibold"
                    style={{
                      backgroundColor: CATEGORY_STYLE[s.category].softBg,
                      color: CATEGORY_STYLE[s.category].accent,
                    }}
                  >
                    {s.category}
                  </span>
                  <span className="text-subtle">{s.sourceName}</span>
                  <span>·</span>
                  <span className="text-subtle">{formatRelativeTime(s.publishedAt)}</span>
                </div>
                <h3 className="text-sm font-semibold text-ink group-hover:text-flame truncate">
                  {s.title}
                </h3>
              </div>

              <div className="flex items-center gap-3 font-mono text-xs text-muted shrink-0">
                <span className="inline-flex items-center gap-1">
                  <ArrowUp className="w-3.5 h-3.5" />
                  {s.upvotes}
                </span>
                <span className="inline-flex items-center gap-1 text-ink">
                  <MessageSquare className="w-3.5 h-3.5 text-flame" />
                  {s.commentCount}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-subtle group-hover:text-flame" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <AssetReportModal
        asset={selectedAsset}
        relatedStories={stories}
        onClose={() => setSelectedAsset(null)}
      />
    </div>
  );
}
