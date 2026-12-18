import type { CommentStance, CoverVariant, StoryCategory } from "@/types";

const publicationName = "Dear Localhost";
const newsletterName = "The Friday Merge";

export const SITE_CONFIG = {
  name: publicationName,
  shortMark: "DL",
  newsletterName,
  openStockUrl: "https://openstock.opendevsociety.org/",
  tagline: "The official publication of Open Dev Society.",
  description: `Read ${newsletterName} every Friday for the week’s biggest developments in AI, software and open source, with original analysis, primary sources and a hands-on example.`,
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
};

export const LIVE_SOURCES = [
  { key: "Hacker News", short: "HN", color: "#D94E28" },
  { key: "GitHub Trending", short: "GitHub", color: "var(--dot-github)" },
  { key: "Lobsters", short: "Lobsters", color: "#DC2626" },
  { key: "Hugging Face Papers", short: "HF Papers", color: "#D97706" },
  { key: "Spaceflight News", short: "Spaceflight", color: "#0EA5E9" },
  { key: "DEV Community", short: "DEV", color: "var(--dot-dev)" },
  { key: "Editorial", short: "Editorial", color: "#8B5CF6" },
] as const;

export const CATEGORIES: StoryCategory[] = ["AI", "Tech", "Markets", "Startups", "Dev", "Science"];

export const COMMENT_STANCES: CommentStance[] = ["Builder", "Skeptic", "Analyst", "Member"];

export const DEFAULT_WATCHLIST_TOPICS: StoryCategory[] = ["AI", "Dev", "Markets"];
export const DEFAULT_WATCHLIST_KEYWORDS: string[] = ["Reasoning", "Silicon", "Agents", "Rust"];

export const CATEGORY_STYLE: Record<
  StoryCategory,
  { accent: string; badgeText: string; softBg: string; cover: CoverVariant; label: string }
> = {
  AI: {
    accent: "var(--cat-ai)",
    badgeText: "#FFFFFF",
    softBg: "var(--cat-ai-bg)",
    cover: "neural-orb",
    label: "AI & Models",
  },
  Tech: {
    accent: "var(--cat-tech)",
    badgeText: "#FFFFFF",
    softBg: "var(--cat-tech-bg)",
    cover: "chip-prism",
    label: "Systems & Silicon",
  },
  Markets: {
    accent: "var(--cat-markets)",
    badgeText: "#FFFFFF",
    softBg: "var(--cat-markets-bg)",
    cover: "market-pulse",
    label: "Capital & Crypto",
  },
  Startups: {
    accent: "var(--cat-startups)",
    badgeText: "#FFFFFF",
    softBg: "var(--cat-startups-bg)",
    cover: "startup-arc",
    label: "Startups & Funding",
  },
  Dev: {
    accent: "var(--cat-dev)",
    badgeText: "#FFFFFF",
    softBg: "var(--cat-dev-bg)",
    cover: "terminal-wave",
    label: "Open Source & Dev",
  },
  Science: {
    accent: "var(--cat-science)",
    badgeText: "#FFFFFF",
    softBg: "var(--cat-science-bg)",
    cover: "quantum-mesh",
    label: "Deep Tech & Science",
  },
};

export const STANCE_META: Record<CommentStance, { badge: string; dot: string; label: string }> = {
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
