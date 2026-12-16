"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CATEGORY_STYLE } from "@/lib/constants";
import { cn, formatPrice, formatRelativeTime } from "@/lib/utils";
import type {
  MarketAssetItem,
  MarketChartRange,
  MarketReportDetail,
  StoryRecord,
} from "@/types";
import {
  Activity,
  ArrowUpRight,
  BarChart2,
  Layers,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";

const TIMEFRAMES: Array<{ key: MarketChartRange; label: string }> = [
  { key: "1d", label: "24H" },
  { key: "7d", label: "7D" },
  { key: "30d", label: "1M" },
  { key: "90d", label: "3M" },
  { key: "1y", label: "1Y" },
];

function formatCompactUsd(val: number | null | undefined): string {
  if (typeof val !== "number" || !Number.isFinite(val) || val <= 0) return "—";
  if (val >= 1e12) return `$${(val / 1e12).toFixed(2)}T`;
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
  if (val >= 1000) return `$${val.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  return `$${val.toFixed(val >= 1 ? 2 : 4)}`;
}

function formatAxisPrice(val: number): string {
  if (val >= 1000) return `$${Math.round(val).toLocaleString("en-US")}`;
  if (val >= 10) return `$${val.toFixed(2)}`;
  if (val >= 1) return `$${val.toFixed(3)}`;
  return `$${val.toFixed(4)}`;
}

function formatChartDate(ts: number, range: MarketChartRange): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  if (range === "1d") {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  if (range === "7d") {
    return d.toLocaleDateString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
    });
  }
  return d.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: range === "1y" ? "2-digit" : undefined,
  });
}

function InteractivePriceChart({
  points,
  avgPrice,
  range,
  positive,
}: {
  points: Array<{ timestamp: number; price: number }>;
  avgPrice: number;
  range: MarketChartRange;
  positive: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const w = 720;
  const h = 250;
  const padX = 12;
  const padY = 18;

  const { coords, min, max, avgY } = useMemo(() => {
    if (points.length === 0) {
      return { coords: [], min: 0, max: 0, avgY: h / 2 };
    }
    const vals = points.map((p) => p.price);
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    const span = maxVal - minVal || maxVal * 0.01 || 1;
    const mapped = points.map((p, i) => {
      const x =
        points.length === 1
          ? w / 2
          : padX + (i / (points.length - 1)) * (w - padX * 2);
      const y = h - padY - ((p.price - minVal) / span) * (h - padY * 2);
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), ...p };
    });
    const avgLineY = Number(
      (h - padY - ((avgPrice - minVal) / span) * (h - padY * 2)).toFixed(1)
    );
    return { coords: mapped, min: minVal, max: maxVal, avgY: avgLineY };
  }, [points, avgPrice]);

  if (coords.length < 2) {
    return (
      <div className="h-[250px] flex items-center justify-center font-mono text-xs text-subtle">
        Insufficient historical points for this window.
      </div>
    );
  }

  const linePts = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const first = coords[0];
  const last = coords[coords.length - 1];
  const areaPts = `${first.x},${h - padY} ${linePts} ${last.x},${h - padY}`;
  const color = positive ? "var(--delta-up)" : "var(--delta-down)";
  const active = hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : last;

  const handlePointer = (clientX: number, rect: DOMRect) => {
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const idx = Math.round(ratio * (coords.length - 1));
    setHoverIdx(idx);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
        <div className="flex items-center gap-3">
          <span className="font-bold text-ink tabular-nums">
            {formatAxisPrice(active.price)}
          </span>
          <span className="text-subtle">{formatChartDate(active.timestamp, range)}</span>
        </div>
        <div className="flex items-center gap-3 text-subtle">
          <span>High: {formatAxisPrice(max)}</span>
          <span>Low: {formatAxisPrice(min)}</span>
        </div>
      </div>

      <div className="relative rounded-lg border border-line bg-canvas p-2 sm:p-3">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-52 sm:h-60 overflow-visible select-none touch-none cursor-crosshair"
          onMouseMove={(e) =>
            handlePointer(e.clientX, e.currentTarget.getBoundingClientRect())
          }
          onTouchMove={(e) => {
            const touch = e.touches[0];
            if (touch) {
              handlePointer(touch.clientX, e.currentTarget.getBoundingClientRect());
            }
          }}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="asset-report-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Subtle gridlines */}
          {[0.25, 0.5, 0.75].map((f) => {
            const gy = padY + f * (h - padY * 2);
            return (
              <line
                key={f}
                x1={padX}
                y1={gy}
                x2={w - padX}
                y2={gy}
                stroke="currentColor"
                strokeOpacity="0.08"
                strokeDasharray="3 4"
              />
            );
          })}

          {/* Mean baseline */}
          <line
            x1={padX}
            y1={avgY}
            x2={w - padX}
            y2={avgY}
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeDasharray="4 4"
          />

          <polygon points={areaPts} fill="url(#asset-report-fill)" />
          <polyline
            fill="none"
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={linePts}
          />

          {/* Active hover hairline */}
          {hoverIdx !== null && coords[hoverIdx] && (
            <line
              x1={coords[hoverIdx].x}
              y1={padY}
              x2={coords[hoverIdx].x}
              y2={h - padY}
              stroke="currentColor"
              strokeOpacity="0.28"
              strokeDasharray="2 3"
            />
          )}

          <circle
            cx={active.x}
            cy={active.y}
            r="4.5"
            fill={color}
            stroke="var(--surface)"
            strokeWidth="2"
          />
        </svg>
      </div>
    </div>
  );
}

export function AssetReportModal({
  asset,
  relatedStories,
  onClose,
}: {
  asset: MarketAssetItem | null;
  relatedStories: StoryRecord[];
  onClose: () => void;
}) {
  const [range, setRange] = useState<MarketChartRange>("7d");
  const [report, setReport] = useState<MarketReportDetail | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!asset) return;
    setRange("7d");
  }, [asset]);

  useEffect(() => {
    if (!asset) return;
    let cancelled = false;
    setLoading(true);

    const cgParam = asset.coingeckoId
      ? `&cgId=${encodeURIComponent(asset.coingeckoId)}`
      : "";
    fetch(
      `/api/markets/${encodeURIComponent(asset.symbol)}?range=${range}${cgParam}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.report) {
          setReport(data.report);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [asset, range]);

  useEffect(() => {
    if (!asset) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [asset, onClose]);

  if (!asset) return null;

  const displayAsset = report?.asset && report.asset.symbol === asset.symbol
    ? { ...asset, ...report.asset, image: asset.image || report.asset.image }
    : asset;

  const fallbackPoints =
    asset.sparkline.length >= 2
      ? asset.sparkline.map((price, idx) => ({
          timestamp:
            Date.now() -
            (7 - Math.round((idx / (asset.sparkline.length - 1)) * 7)) * 86_400_000,
          price,
        }))
      : [{ timestamp: Date.now() - 3600_000, price: asset.price }, { timestamp: Date.now(), price: asset.price }];

  const chartPoints =
    report && report.asset.symbol === asset.symbol && report.points.length >= 2
      ? report.points
      : fallbackPoints;

  const stats =
    report && report.asset.symbol === asset.symbol
      ? report.stats
      : {
          open: chartPoints[0]?.price ?? asset.price,
          high: asset.high24h ?? Math.max(...chartPoints.map((p) => p.price)),
          low: asset.low24h ?? Math.min(...chartPoints.map((p) => p.price)),
          avgPrice: asset.price,
          periodReturnPct: asset.change24h,
          volatilityPct: 0,
        };

  const positive = stats.periodReturnPct >= 0;

  const matchedStories = relatedStories
    .filter((s) => {
      const hay = `${s.title} ${s.summary}`.toLowerCase();
      return (
        hay.includes(asset.symbol.toLowerCase()) ||
        hay.includes(asset.name.toLowerCase()) ||
        (asset.kind === "crypto" &&
          /\b(bitcoin|ethereum|crypto|stablecoin|defi|blockchain|token)\b/.test(hay)) ||
        (asset.kind === "tech" &&
          /\b(chip|silicon|ai|gpu|nvidia|apple|microsoft|cloud|datacenter)\b/.test(hay))
      );
    })
    .slice(0, 4);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`${displayAsset.name} chart and market report`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-xl border border-line bg-surface shadow-card p-5 sm:p-7 space-y-6"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-center gap-3 min-w-0">
            {displayAsset.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={displayAsset.image}
                alt={displayAsset.name}
                className="w-10 h-10 rounded-full border border-line bg-canvas object-cover shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full border border-line bg-ink text-canvas font-mono text-xs font-bold flex items-center justify-center shrink-0">
                {displayAsset.symbol.slice(0, 4)}
              </div>
            )}

            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-2xl sm:text-3xl text-ink leading-tight">
                  {displayAsset.name}
                </h2>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-surface-2 border border-line text-ink">
                  {displayAsset.symbol}
                </span>
                {displayAsset.rank && displayAsset.kind === "crypto" && (
                  <span className="font-mono text-[11px] text-subtle">
                    Rank #{displayAsset.rank}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded font-mono text-[10px] font-medium border border-emerald-500/30 bg-emerald-500/10 text-delta-up">
                  {displayAsset.sourceLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-3">
                <span className="font-mono text-2xl font-bold text-ink tabular-nums">
                  {formatPrice(displayAsset.price)}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums",
                    positive ? "text-delta-up" : "text-delta-down"
                  )}
                >
                  {positive ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5" />
                  )}
                  {positive ? "+" : ""}
                  {stats.periodReturnPct.toFixed(2)}% ({range.toUpperCase()})
                </span>
                <span className="font-mono text-[10px] text-subtle">
                  Updated {formatRelativeTime(displayAsset.updatedAt)}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close asset report"
            className="p-1.5 rounded-md border border-line bg-canvas text-muted hover:text-ink transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Timeframe Selector + Interactive Chart */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 rounded-md border border-line bg-canvas p-0.5">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.key}
                  type="button"
                  onClick={() => setRange(tf.key)}
                  className={cn(
                    "px-2.5 py-1 rounded font-mono text-[11px] font-medium transition-colors",
                    range === tf.key
                      ? "bg-ink text-canvas font-semibold"
                      : "text-muted hover:text-ink"
                  )}
                >
                  {tf.label}
                </button>
              ))}
            </div>
            {loading && (
              <span className="font-mono text-[11px] text-flame animate-pulse">
                Loading {range.toUpperCase()} series…
              </span>
            )}
          </div>

          <InteractivePriceChart
            points={chartPoints}
            avgPrice={stats.avgPrice}
            range={range}
            positive={positive}
          />
        </div>

        {/* Key Market Telemetry Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-lg border border-line bg-canvas p-3 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
              {displayAsset.marketCap ? "Market Cap" : "Period Open"}
            </div>
            <div className="font-mono text-sm font-bold text-ink tabular-nums">
              {displayAsset.marketCap
                ? formatCompactUsd(displayAsset.marketCap)
                : formatAxisPrice(stats.open)}
            </div>
          </div>
          <div className="rounded-lg border border-line bg-canvas p-3 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
              {displayAsset.volume24h ? "24h Volume" : "Period Average"}
            </div>
            <div className="font-mono text-sm font-bold text-ink tabular-nums">
              {displayAsset.volume24h
                ? formatCompactUsd(displayAsset.volume24h)
                : formatAxisPrice(stats.avgPrice)}
            </div>
          </div>
          <div className="rounded-lg border border-line bg-canvas p-3 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
              {range.toUpperCase()} Range
            </div>
            <div className="font-mono text-xs font-semibold text-ink tabular-nums">
              {formatAxisPrice(stats.low)} – {formatAxisPrice(stats.high)}
            </div>
          </div>
          <div className="rounded-lg border border-line bg-canvas p-3 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
              Step Volatility
            </div>
            <div className="font-mono text-sm font-bold text-ink tabular-nums">
              {stats.volatilityPct.toFixed(2)}%
            </div>
          </div>
        </div>

        {/* Structured Market Report */}
        {report?.analysis && (
          <section className="rounded-lg border border-line bg-canvas p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
              <div className="flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-flame" />
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-ink">
                  Market Report &amp; Technical Readout
                </h3>
              </div>
              <span
                className={cn(
                  "px-2 py-0.5 rounded font-mono text-[10px] font-semibold border",
                  report.analysis.regime === "Bullish Momentum"
                    ? "border-emerald-500/30 bg-emerald-500/10 text-delta-up"
                    : report.analysis.regime === "Pullback / Consolidation"
                    ? "border-red-500/30 bg-red-500/10 text-delta-down"
                    : "border-line bg-surface-2 text-ink"
                )}
              >
                {report.analysis.regime}
              </span>
            </div>

            <p className="text-sm text-ink leading-relaxed">{report.analysis.summary}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-subtle">
                  <Layers className="w-3.5 h-3.5 text-flame" />
                  <span>Key Reference Levels</span>
                </div>
                <ul className="space-y-1.5 font-mono text-xs text-ink">
                  {report.analysis.keyLevels.map((lvl, i) => (
                    <li
                      key={i}
                      className="px-2.5 py-1.5 rounded bg-surface border border-line"
                    >
                      {lvl}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-subtle">
                  <Activity className="w-3.5 h-3.5 text-flame" />
                  <span>Market Depth &amp; Highlights</span>
                </div>
                <ul className="space-y-1.5 text-xs text-muted">
                  {report.analysis.highlights.map((h, i) => (
                    <li
                      key={i}
                      className="px-2.5 py-1.5 rounded bg-surface border border-line text-ink"
                    >
                      {h}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* Related Community Discussions */}
        {matchedStories.length > 0 && (
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-ink">
              Related Dear Localhost Discussions
            </h3>
            <div className="rounded-lg border border-line bg-canvas divide-y divide-line overflow-hidden">
              {matchedStories.map((s) => (
                <Link
                  key={s.id}
                  href={`/story/${s.slug}`}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-surface transition-colors group"
                >
                  <div className="min-w-0 space-y-0.5">
                    <span
                      className="inline-block px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold"
                      style={{
                        backgroundColor: CATEGORY_STYLE[s.category].softBg,
                        color: CATEGORY_STYLE[s.category].accent,
                      }}
                    >
                      {s.category}
                    </span>
                    <p className="text-xs font-semibold text-ink group-hover:text-flame truncate">
                      {s.title}
                    </p>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-subtle group-hover:text-flame shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
