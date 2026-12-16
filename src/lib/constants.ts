import type { CommentStance, CoverVariant, ScienceDiscipline, StoryCategory } from "@/types";

export const SITE_CONFIG = {
  name: "Kyber",
  shortMark: "KB",
  tagline: "Real-time tech & science dispatches, research papers, and builder debate.",
  description:
    "Kyber syncs Hacker News, GitHub Trending, Lobsters, Hugging Face Papers, Quanta Magazine, Phys.org, arXiv, OpenAlex, Nature, Spaceflight News, DEV, CoinGecko, and equity tickers continuously.",
  footerHeadline: "Signal over noise.",
  footerDescription:
    "Kyber is an open-source tech & science newsroom and community forum under Open Dev Society—syncing Hacker News, GitHub, Lobsters, HF Papers, Quanta, Phys.org, arXiv, OpenAlex, Nature, Spaceflight, DEV, and live markets into citation-first threads.",
  repoUrl: "https://github.com/Open-Dev-Society/Newsforum",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
};

export interface OrgHandle {
  id: "website" | "github" | "x" | "discord" | "linkedin" | "email";
  platform: string;
  handle: string;
  href: string;
  external: boolean;
}

export const ORGANIZATION_CONFIG = {
  name: "Open Dev Society",
  shortMark: "ODS",
  tagline: "Open-source projects, free education & collaborative engineering",
  ctaHeadline: "Build it with us.",
  ctaDescription:
    "Free, open-source tools made in public by developers, founders and creators. Pick a project; your first change can ship this week.",
  website: "https://opendevsociety.org",
  contributeUrl: "https://opendevsociety.org/contribute",
  discordUrl: "https://discord.gg/9xywA3pj",
  codeOfConductUrl: "https://opendevsociety.org/contribute#values",
  repoUrl: "https://github.com/Open-Dev-Society/Newsforum",
  email: "opendevsociety@gmail.com",
  pages: [
    { label: "Projects", note: "the work", href: "https://opendevsociety.org/projects" },
    { label: "Contributors", note: "the people", href: "https://opendevsociety.org/contributors" },
    { label: "Manifesto", note: "what we believe", href: "https://opendevsociety.org/manifesto" },
    { label: "Contribute", note: "start here", href: "https://opendevsociety.org/contribute" },
    { label: "What people say", note: "press, partners", href: "https://opendevsociety.org/word-of-mouth" },
  ],
  handles: [
    {
      id: "github",
      platform: "GitHub",
      handle: "Open-Dev-Society",
      href: "https://github.com/Open-Dev-Society",
      external: true,
    },
    {
      id: "discord",
      platform: "Discord",
      handle: "discord.gg/9xywA3pj",
      href: "https://discord.gg/9xywA3pj",
      external: true,
    },
    {
      id: "linkedin",
      platform: "LinkedIn",
      handle: "opendevsociety-in",
      href: "https://www.linkedin.com/company/opendevsociety-in/",
      external: true,
    },
    {
      id: "x",
      platform: "X",
      handle: "@opendevsociety",
      href: "https://x.com/opendevsociety",
      external: true,
    },
    {
      id: "email",
      platform: "Email",
      handle: "opendevsociety@gmail.com",
      href: "mailto:opendevsociety@gmail.com",
      external: false,
    },
    {
      id: "website",
      platform: "Website",
      handle: "opendevsociety.org",
      href: "https://opendevsociety.org",
      external: true,
    },
  ] satisfies OrgHandle[],
};

export const LIVE_SOURCES = [
  { key: "Hacker News", short: "HN", color: "#D94E28" },
  { key: "GitHub Trending", short: "GitHub", color: "var(--dot-github)" },
  { key: "Lobsters", short: "Lobsters", color: "#DC2626" },
  { key: "Hugging Face Papers", short: "HF Papers", color: "#D97706" },
  { key: "Spaceflight News", short: "Spaceflight", color: "#0EA5E9" },
  { key: "DEV Community", short: "DEV", color: "var(--dot-dev)" },
  { key: "Quanta Magazine", short: "Quanta", color: "#EA580C" },
  { key: "Phys.org", short: "Phys.org", color: "#0284C7" },
  { key: "arXiv", short: "arXiv", color: "#B91C1C" },
  { key: "OpenAlex", short: "OpenAlex", color: "#0D9488" },
  { key: "Nature", short: "Nature", color: "#16A34A" },
  { key: "Editorial", short: "Editorial", color: "#8B5CF6" },
] as const;

export const CATEGORIES: StoryCategory[] = [
  "AI",
  "Tech",
  "Markets",
  "Startups",
  "Dev",
  "Science",
];

export const SCIENCE_DISCIPLINES: Array<{
  key: ScienceDiscipline;
  label: string;
  accent: string;
  softBg: string;
}> = [
  {
    key: "physics",
    label: "Physics",
    accent: "#0284C7",
    softBg: "rgba(2, 132, 199, 0.12)",
  },
  {
    key: "chemistry",
    label: "Chemistry",
    accent: "#0D9488",
    softBg: "rgba(13, 148, 136, 0.12)",
  },
  {
    key: "math",
    label: "Math",
    accent: "#7C3AED",
    softBg: "rgba(124, 58, 237, 0.12)",
  },
  {
    key: "biology",
    label: "Biology",
    accent: "#16A34A",
    softBg: "rgba(22, 163, 74, 0.12)",
  },
];

export const SCIENCE_DISCIPLINE_META: Record<
  ScienceDiscipline,
  { key: ScienceDiscipline; label: string; accent: string; softBg: string }
> = Object.fromEntries(
  SCIENCE_DISCIPLINES.map((d) => [d.key, d])
) as Record<
  ScienceDiscipline,
  { key: ScienceDiscipline; label: string; accent: string; softBg: string }
>;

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
