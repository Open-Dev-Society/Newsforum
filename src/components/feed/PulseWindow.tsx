"use client";

import React from "react";
import Link from "next/link";
import { CATEGORIES } from "@/lib/constants";
import type { MarketSnapshot, StoryCategory, StoryRecord } from "@/types";
import { cn, formatPrice, formatRelativeTime } from "@/lib/utils";
import { ArrowRight, Check, Play } from "lucide-react";

interface PulseWindowProps {
  stories: StoryRecord[];
  markets: MarketSnapshot[];
  onSelectCategory: (cat: StoryCategory) => void;
}

export function PulseWindow({
  stories,
  markets,
  onSelectCategory,
}: PulseWindowProps) {
  const totalThreads = stories.length;
  const totalReplies = stories.reduce((sum, s) => sum + s.commentCount, 0);

  // Real category bar distribution for top-right white telemetry card
  const barStats = CATEGORIES.map((cat) => ({
    cat,
    count: stories.filter((s) => s.category === cat).length,
  }));
  const maxBar = Math.max(1, ...barStats.map((b) => b.count));

  // Real recent synced threads for bottom-left "While you slept" floating checklist
  const sleptDone = stories.slice(0, 3);
  const sleptActive = stories[3] ?? stories[0];
  const btc = markets.find((m) => m.symbol === "BTC") ?? markets[0];

  return (
    <section aria-label="Kyber Dispatch Hero" className="pt-4 sm:pt-6 pb-2 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left Column: Mixed Geometric Display + Serif Italic with Curved Vermilion Underline */}
        <div className="lg:col-span-6 space-y-6">
          <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-[56px] tracking-[-0.03em] leading-[1.04] text-ink">
            The tech forum
            <br />
            that{" "}
            <span className="relative inline-block font-serif italic font-normal pr-1">
              never sleeps.
              <svg
                viewBox="0 0 260 18"
                fill="none"
                aria-hidden="true"
                className="absolute left-0 -bottom-2 w-full h-3.5 text-[#D94E28]"
                preserveAspectRatio="none"
              >
                <path
                  d="M2 13.5C68 3.5 186 2.5 258 9.5"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          <p className="text-sm sm:text-[15px] text-muted max-w-md leading-relaxed pt-1">
            Kyber reads Hacker News, GitHub, and DEV continuously, then ranks
            what builders actually debate. Wake up to signal, not noise.
          </p>

          {/* Pill CTAs */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="#wire"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D94E28] hover:bg-[#BF411E] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
            >
              <span>Browse front page</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>

            <Link
              href="/forum"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-line-strong bg-surface hover:bg-surface-2 text-ink text-xs sm:text-sm font-medium transition-colors"
            >
              <span className="w-4 h-4 rounded-full border border-line-strong flex items-center justify-center">
                <Play className="w-2 h-2 fill-current ml-0.5" />
              </span>
              <span>Join live debates</span>
            </Link>
          </div>

          {/* Community Social Proof Row */}
          <div className="flex items-center gap-3 pt-2">
            <div className="flex -space-x-2">
              {["AR", "RV", "ML", "ST"].map((init) => (
                <span
                  key={init}
                  className="w-7 h-7 rounded-full bg-ink text-canvas border-2 border-canvas flex items-center justify-center font-mono text-[9px] font-bold"
                >
                  {init}
                </span>
              ))}
            </div>

            <div className="text-xs leading-tight">
              <div className="text-[#D94E28] tracking-wider text-[11px]" aria-hidden="true">
                ★★★★★
              </div>
              <div className="text-muted text-[11px]">
                Active across{" "}
                <span className="font-semibold text-ink">{totalThreads} threads</span> &amp;{" "}
                <span className="font-semibold text-ink">{totalReplies} replies</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Monochrome Editorial Frame + Offset Vermilion Layer + Floating Cards */}
        <div className="lg:col-span-6 relative pb-6 sm:pb-8 sm:pl-6">
          <div className="relative">
            {/* Signature Offset Burnt Vermilion Corner Block */}
            <div
              aria-hidden="true"
              className="absolute inset-0 translate-x-2.5 translate-y-2.5 sm:translate-x-3 sm:translate-y-3 rounded-2xl bg-[#D94E28]"
            />

            {/* Main High-Contrast Kyber Crystal & Signal Frame */}
            <div className="relative rounded-2xl bg-[#151513] border border-black/20 overflow-hidden aspect-[4/3] sm:aspect-[16/11] shadow-sheet">
              <svg
                viewBox="0 0 640 440"
                className="w-full h-full object-cover"
                aria-hidden="true"
                preserveAspectRatio="xMidYMid slice"
              >
                <defs>
                  <radialGradient id="kyberGlow" cx="47%" cy="44%" r="48%">
                    <stop offset="0%" stopColor="#D94E28" stopOpacity="0.34" />
                    <stop offset="48%" stopColor="#D94E28" stopOpacity="0.09" />
                    <stop offset="100%" stopColor="#151513" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="crystalLeft" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#3B3934" />
                    <stop offset="100%" stopColor="#1E1D1B" />
                  </linearGradient>
                  <linearGradient id="crystalRight" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#262522" />
                    <stop offset="100%" stopColor="#121210" />
                  </linearGradient>
                  <linearGradient id="coreFlame" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF7A52" />
                    <stop offset="55%" stopColor="#D94E28" />
                    <stop offset="100%" stopColor="#8F2A11" />
                  </linearGradient>
                  <linearGradient id="waveGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#57554F" stopOpacity="0.35" />
                    <stop offset="45%" stopColor="#D94E28" stopOpacity="0.95" />
                    <stop offset="75%" stopColor="#F6F4EE" stopOpacity="0.85" />
                    <stop offset="100%" stopColor="#57554F" stopOpacity="0.3" />
                  </linearGradient>
                  <pattern id="kyberDots" width="22" height="22" patternUnits="userSpaceOnUse">
                    <circle cx="2" cy="2" r="1" fill="#4B4942" opacity="0.55" />
                  </pattern>
                </defs>

                {/* Base + Dot Matrix + Core Aura */}
                <rect width="640" height="440" fill="#151513" />
                <rect width="640" height="440" fill="url(#kyberDots)" />
                <rect width="640" height="440" fill="url(#kyberGlow)" />

                {/* Subtle Isometric Wireframe Floor Grid */}
                <g stroke="#2D2C27" strokeWidth="1" opacity="0.75">
                  <line x1="60" y1="315" x2="580" y2="315" />
                  <line x1="95" y1="355" x2="545" y2="355" />
                  <line x1="125" y1="395" x2="515" y2="395" />
                  <line x1="160" y1="275" x2="80" y2="430" />
                  <line x1="230" y1="275" x2="185" y2="430" />
                  <line x1="300" y1="275" x2="300" y2="430" />
                  <line x1="370" y1="275" x2="415" y2="430" />
                  <line x1="440" y1="275" x2="520" y2="430" />
                </g>

                {/* Orbital Telemetry Rings Behind Crystal */}
                <g transform="translate(295, 195)">
                  <g className="anim-orbit-cw">
                    <circle r="118" fill="none" stroke="#36342F" strokeWidth="1" strokeDasharray="4 6" />
                    <circle cx="-118" cy="0" r="3" fill="#D94E28" />
                  </g>
                  <g className="anim-orbit-ccw">
                    <circle r="86" fill="none" stroke="#4D4A42" strokeWidth="1" opacity="0.7" />
                    <circle cx="86" cy="-18" r="2.5" fill="#F6F4EE" opacity="0.75" />
                  </g>
                </g>

                {/* Signal Connector Lines to Live Source Nodes */}
                <g stroke="#6C685E" strokeWidth="1.3" strokeDasharray="4 4" fill="none" className="anim-signal-flow">
                  <path d="M138 158 L295 195" />
                  <path d="M165 256 L295 195" />
                  <path d="M476 238 L295 195" />
                  <path d="M445 330 L295 195" />
                </g>

                {/* Faceted Kyber Crystal Centerpiece */}
                <g transform="translate(295, 192)">
                  <g className="anim-kyber-float">
                    {/* Outer Glass Aura Facets */}
                    <polygon
                      points="0,-96 52,-42 40,68 0,104 -40,68 -52,-42"
                      fill="url(#crystalLeft)"
                      stroke="#757268"
                      strokeWidth="1.2"
                    />
                    {/* Right Shaded Crystal Plane */}
                    <polygon
                      points="0,-96 52,-42 40,68 0,104"
                      fill="url(#crystalRight)"
                      opacity="0.92"
                    />
                    {/* Glowing Inner Kyber Core Shard */}
                    <polygon
                      points="0,-56 26,-16 18,46 0,68 -18,46 -26,-16"
                      fill="url(#coreFlame)"
                      className="anim-kyber-core"
                    />
                    {/* Crisp Specular Edge Highlight */}
                    <polyline
                      points="-52,-42 0,-96 52,-42"
                      fill="none"
                      stroke="#F6F4EE"
                      strokeWidth="1.5"
                      strokeOpacity="0.55"
                    />
                    <line x1="0" y1="-96" x2="0" y2="104" stroke="#F6F4EE" strokeWidth="1" strokeOpacity="0.3" />
                    <polyline
                      points="-52,-42 0,-16 52,-42"
                      fill="none"
                      stroke="#F6F4EE"
                      strokeWidth="1"
                      strokeOpacity="0.32"
                    />
                    <polyline
                      points="-40,68 0,46 40,68"
                      fill="none"
                      stroke="#141413"
                      strokeWidth="1.2"
                      strokeOpacity="0.55"
                    />
                  </g>
                </g>

                {/* Live Signal Frequency Waveform Ribbon */}
                <g transform="translate(362, 272)">
                  {[
                    8, 14, 22, 12, 28, 38, 24, 46, 30, 18, 40, 52, 34, 20, 44, 26, 14, 22, 12, 8,
                  ].map((h, i) => (
                    <rect
                      key={i}
                      x={i * 11}
                      y={28 - h / 2}
                      width="4.5"
                      height={h}
                      rx="2.25"
                      fill="url(#waveGrad)"
                      className="anim-wave-bar"
                      style={{ animationDelay: `${(i * 0.08).toFixed(2)}s` }}
                    />
                  ))}
                </g>

                {/* Orbital Source Badges */}
                <g fontFamily="JetBrains Mono, monospace" fontSize="11" fontWeight="600">
                  <g transform="translate(96, 142)">
                    <rect width="68" height="28" rx="14" fill="#22211E" stroke="#3D3B35" />
                    <circle cx="14" cy="14" r="3.5" fill="#D94E28" />
                    <text x="25" y="18" fill="#F6F4EE">HN</text>
                  </g>
                  <g transform="translate(110, 242)">
                    <rect width="84" height="28" rx="14" fill="#22211E" stroke="#3D3B35" />
                    <circle cx="14" cy="14" r="3.5" fill="#F6F4EE" />
                    <text x="25" y="18" fill="#F6F4EE">GITHUB</text>
                  </g>
                  <g transform="translate(468, 222)">
                    <rect width="76" height="28" rx="14" fill="#22211E" stroke="#3D3B35" />
                    <circle cx="14" cy="14" r="3.5" fill="#D94E28" />
                    <text x="25" y="18" fill="#F6F4EE">DEV.to</text>
                  </g>
                  <g transform="translate(422, 336)">
                    <rect width="106" height="28" rx="14" fill="#22211E" stroke="#3D3B35" />
                    <circle cx="14" cy="14" r="3.5" fill="#4ADE80" />
                    <text x="25" y="18" fill="#F6F4EE">CoinGecko</text>
                  </g>
                </g>
              </svg>

              {/* Top-left Frosted Pill */}
              <div className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#141413]/75 backdrop-blur-sm border border-white/15 text-[11px] font-mono text-white/90 inline-flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#D94E28] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#D94E28]" />
                </span>
                <span>Synced live · HN + GitHub + DEV</span>
              </div>

              {/* Top-Right Floating Mini Telemetry Card (Real Topic Bars) */}
              <div className="absolute top-3.5 right-3.5 w-44 rounded-xl bg-white text-[#141413] p-3 shadow-card border border-[#E4E0D5]">
                <div className="text-[10px] text-[#57554F] font-medium">Threads live</div>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="font-display font-bold text-xl tabular-nums leading-none">
                    {totalThreads}
                  </span>
                  <span className="font-mono text-[10px] text-[#85827A]">active</span>
                </div>

                {/* 6 Real Topic Bars */}
                <div className="mt-2.5 flex items-end gap-1.5 h-9">
                  {barStats.map(({ cat, count }, idx) => {
                    const heightPct = Math.max(24, Math.round((count / maxBar) * 100));
                    const isTop = count === maxBar && idx === barStats.findIndex((b) => b.count === maxBar);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          onSelectCategory(cat);
                          document.getElementById("wire")?.scrollIntoView({ behavior: "smooth" });
                        }}
                        title={`${cat}: ${count} threads`}
                        className="flex-1 h-full flex items-end group"
                      >
                        <span
                          className={cn(
                            "w-full rounded-sm transition-colors",
                            isTop
                              ? "bg-[#141413]"
                              : "bg-[#E4E0D5] group-hover:bg-[#D94E28]"
                          )}
                          style={{ height: `${heightPct}%` }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom-Left Overlapping "While you slept" Live Forum Activity Card */}
            <div className="relative mt-4 sm:mt-0 sm:absolute sm:-bottom-6 sm:-left-6 z-20 rounded-xl bg-white text-[#141413] p-3.5 sm:p-4 shadow-sheet border border-[#E4E0D5] sm:w-[325px]">
              <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#EDEAE0]">
                <span className="text-xs font-bold tracking-tight">While you slept</span>
                <span className="font-mono text-[10px] text-[#85827A]">
                  {btc ? `BTC ${formatPrice(btc.price)}` : "Live feed"}
                </span>
              </div>

              <div className="space-y-2">
                {sleptDone.map((item) => (
                  <Link
                    key={item.id}
                    href={`/story/${item.slug}`}
                    className="flex items-center justify-between gap-2.5 group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-4 h-4 rounded-full bg-[#141413] text-white flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                      <span className="text-[11px] font-medium text-[#141413] group-hover:text-[#D94E28] truncate">
                        {item.title}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#85827A] shrink-0">
                      {formatRelativeTime(item.publishedAt)}
                    </span>
                  </Link>
                ))}

                {sleptActive && (
                  <Link
                    href={`/story/${sleptActive.slug}#forum`}
                    className="flex items-center justify-between gap-2.5 pt-0.5 group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-4 h-4 rounded-full border border-dashed border-[#D94E28] flex items-center justify-center shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D94E28]" />
                      </span>
                      <span className="text-[11px] font-medium text-[#57554F] group-hover:text-[#141413] truncate">
                        {sleptActive.title}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] font-semibold text-[#D94E28] shrink-0">
                      Active thread
                    </span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Source Wordmark Strip (Matching Reference Footer Bar) */}
      <div className="border-t border-line pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="font-mono text-[10px] leading-tight text-subtle shrink-0">
          Indexing live across
          <br />
          real builder sources
        </div>

        <div className="flex flex-wrap items-center gap-x-8 gap-y-2 text-subtle">
          <span className="font-serif italic text-base text-muted">Hacker News</span>
          <span className="font-mono text-xs font-bold tracking-[0.18em] text-muted">
            GITHUB
          </span>
          <span className="font-display font-bold text-sm tracking-tight text-muted">
            DEV.to
          </span>
          <span className="font-sans text-sm font-medium tracking-wide text-muted">
            CoinGecko
          </span>
          <span className="font-mono text-xs font-extrabold tracking-[0.14em] text-muted">
            OPEN SOURCE
          </span>
          <span className="font-serif italic text-base text-muted">Silicon Wire</span>
        </div>
      </div>
    </section>
  );
}
