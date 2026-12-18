"use client";

import React, { useState } from "react";
import Link from "next/link";
import { openStockAssetUrl } from "@/lib/openstock";
import { CATEGORY_STYLE } from "@/lib/constants";
import type { MarketSnapshot, StoryRecord } from "@/types";
import { cn, formatPrice, formatRelativeTime } from "@/lib/utils";
import { ArrowUp, ArrowUpRight, MessageSquare, RefreshCw } from "lucide-react";

import { MiniSparkline } from "./Sparkline";
import { AssetMark } from "../feed/Marks";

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

  const syncNow = async () => {
    setSyncing(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error();
      if (data.markets) setMarkets(data.markets);
      if (data.stories) {
        setStories(
          (data.stories as StoryRecord[]).filter(
            (s) => s.category === "Markets" || s.category === "Tech" || s.category === "AI",
          ),
        );
      }
      window.dispatchEvent(new CustomEvent("openforum:feed-updated", { detail: data }));
      setStatusMsg(
        `Synced ${data.updatedMarkets ?? 0} live quotes at ${new Date().toLocaleTimeString()}`,
      );
    } catch {
      setStatusMsg("Couldn’t refresh prices. Try again.");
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
          <div className="inline-flex items-center rounded-xl border border-line bg-surface p-1">
            {(
              [
                { key: "all", label: "All assets" },
                { key: "crypto", label: "Crypto" },
                { key: "equities", label: "Tech stocks" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                aria-pressed={assetFilter === tab.key}
                onClick={() => setAssetFilter(tab.key)}
                className={cn(
                  "px-3 py-2 rounded-lg text-[13px] font-medium transition-colors",
                  assetFilter === tab.key
                    ? "bg-flame-soft text-flame font-semibold"
                    : "text-muted hover:text-ink",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-muted">{statusMsg}</span>
        </div>

        <button type="button" onClick={syncNow} disabled={syncing} className="primary-button">
          <RefreshCw className={cn("w-3.5 h-3.5", syncing && "animate-spin")} />
          <span>{syncing ? "Syncing..." : "Refresh prices"}</span>
        </button>
      </div>

      {/* Market Quote Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleMarkets.map((m) => {
          const up = m.changePct >= 0;
          const liveLabel = m.kind === "crypto" ? "CoinGecko" : "Yahoo Finance";
          return (
            <a
              key={m.id}
              href={openStockAssetUrl(m)}
              className="panel group block p-5 sm:p-6 space-y-5 hover:border-flame/60 hover:bg-surface-2/40"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <AssetMark symbol={m.symbol} />
                    <span className="text-base font-semibold text-ink">{m.symbol}</span>
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[11px] font-medium border",
                        m.isLive
                          ? "border-emerald-500/30 bg-emerald-500/10 text-delta-up"
                          : "border-line bg-surface-2 text-subtle",
                      )}
                    >
                      {m.isLive ? liveLabel : "Snapshot"}
                    </span>
                  </div>
                  <p className="text-xs text-muted mt-1 ms-[34px]">{m.name}</p>
                </div>

                <span
                  className={cn(
                    "text-[13px] font-semibold tabular-nums",
                    up ? "text-delta-up" : "text-delta-down",
                  )}
                >
                  {up ? "▲" : "▼"} {Math.abs(m.changePct).toFixed(2)}%
                </span>
              </div>

              <div className="flex items-end justify-between gap-2 pt-1">
                <div>
                  <div className="text-[26px] tracking-tight font-semibold text-ink tabular-nums">
                    {formatPrice(m.price)}
                  </div>
                  <div className="text-[11px] text-subtle mt-0.5">
                    Updated {formatRelativeTime(m.updatedAt)}
                  </div>
                </div>
                <MiniSparkline symbol={m.symbol} data={m.sparkline} positive={up} />
              </div>
              <span className="flex items-center justify-between border-t border-line pt-3 text-xs font-medium text-muted group-hover:text-flame">
                Open in OpenStock <ArrowUpRight size={15} />
              </span>
            </a>
          );
        })}
      </div>

      {/* Related Market & Infra Threads */}
      <section className="space-y-3">
        <h2 className="section-title">Related stories</h2>
        <div className="panel divide-y divide-line shadow-wire overflow-hidden">
          {stories.slice(0, 10).map((story) => (
            <Link
              key={story.id}
              href={`/story/${story.slug}`}
              className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-canvas transition-colors group"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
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
                <h3 className="text-base tracking-tight font-semibold text-ink group-hover:text-flame">
                  {story.title}
                </h3>
              </div>

              <div className="flex items-center gap-3 text-xs text-muted shrink-0">
                <span className="hidden sm:inline-flex items-center gap-1">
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
