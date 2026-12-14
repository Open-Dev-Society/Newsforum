import type { CommentStance, CoverVariant, StoryCategory } from "@/types";

export const SITE_CONFIG = {
  name: "Kyber",
  shortMark: "KB",
  tagline: "Real-time tech dispatches, research papers, and builder debate.",
  description:
    "Kyber syncs Hacker News, GitHub Trending, Lobsters, Hugging Face Papers, Spaceflight News, DEV, CoinGecko, and equity tickers continuously.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
};

export const LIVE_SOURCES = [
  { key: "Hacker News", short: "HN", color: "#D94E28" },
  { key: "GitHub Trending", short: "GitHub", color: "#141413" },
  { key: "Lobsters", short: "Lobsters", color: "#991B1B" },
  { key: "Hugging Face Papers", short: "HF Papers", color: "#B45309" },
  { key: "Spaceflight News", short: "Spaceflight", color: "#0369A1" },
  { key: "DEV Community", short: "DEV", color: "#3F3D38" },
] as const;

export const CATEGORIES: StoryCategory[] = [
  "AI",
  "Tech",
  "Markets",
  "Startups",
  "Dev",
  "Science",
];

export const COMMENT_STANCES: CommentStance[] = [
  "Builder",
  "Skeptic",
  "Analyst",
  "Member",
];

export const DEFAULT_WATCHLIST_TOPICS: StoryCategory[] = ["AI", "Dev", "Markets"];
export const DEFAULT_WATCHLIST_KEYWORDS: string[] = [
  "Reasoning",
  "Silicon",
  "Agents",
  "Rust",
];

export const CATEGORY_STYLE: Record<
  StoryCategory,
  { accent: string; badgeText: string; softBg: string; cover: CoverVariant; label: string }
> = {
  AI: {
    accent: "#D94E28",
    badgeText: "#FFFFFF",
    softBg: "rgba(217, 78, 40, 0.11)",
    cover: "neural-orb",
    label: "AI & Models",
  },
  Tech: {
    accent: "#141413",
    badgeText: "#FFFFFF",
    softBg: "rgba(20, 20, 19, 0.08)",
    cover: "chip-prism",
    label: "Systems & Silicon",
  },
  Markets: {
    accent: "#15803D",
    badgeText: "#FFFFFF",
    softBg: "rgba(21, 128, 61, 0.11)",
    cover: "market-pulse",
    label: "Capital & Crypto",
  },
  Startups: {
    accent: "#B45309",
    badgeText: "#FFFFFF",
    softBg: "rgba(180, 83, 9, 0.11)",
    cover: "startup-arc",
    label: "Startups & Funding",
  },
  Dev: {
    accent: "#3F3D38",
    badgeText: "#FFFFFF",
    softBg: "rgba(63, 61, 56, 0.10)",
    cover: "terminal-wave",
    label: "Open Source & Dev",
  },
  Science: {
    accent: "#57554F",
    badgeText: "#FFFFFF",
    softBg: "rgba(87, 85, 79, 0.10)",
    cover: "quantum-mesh",
    label: "Deep Tech & Science",
  },
};

export const STANCE_META: Record<
  CommentStance,
  { badge: string; dot: string; label: string }
> = {
  Builder: {
    badge: "bg-emerald-500/10 text-delta-up border-emerald-500/25",
    dot: "bg-delta-up",
    label: "Builder",
  },
  Skeptic: {
    badge: "bg-red-500/10 text-delta-down border-red-500/25",
    dot: "bg-delta-down",
    label: "Skeptic",
  },
  Analyst: {
    badge: "bg-flame-soft text-flame border-flame/25",
    dot: "bg-flame",
    label: "Analyst",
  },
  Member: {
    badge: "bg-surface-2 text-muted border-line",
    dot: "bg-muted",
    label: "Member",
  },
};
