export type StoryCategory =
  | "AI"
  | "Tech"
  | "Markets"
  | "Startups"
  | "Dev"
  | "Science";

export type CoverVariant =
  | "neural-orb"
  | "market-pulse"
  | "chip-prism"
  | "terminal-wave"
  | "startup-arc"
  | "orbit-net"
  | "quantum-mesh"
  | "signal-radar";

export type ReactionKind = "upvote" | "fire" | "mindblown" | "bullish" | "skeptic";

export type CommentStance = "Builder" | "Skeptic" | "Analyst" | "Member";

export interface RepoStats {
  stars?: number;
  forks?: number;
  language?: string;
  hnScore?: number;
  hnComments?: number;
  devReactions?: number;
  lobstersScore?: number;
  lobstersComments?: number;
  hfUpvotes?: number;
  hfComments?: number;
  paperId?: string;
  imageUrl?: string;
}

export interface SyncSourceStatus {
  source: string;
  label: string;
  count: number;
  status: "ok" | "fallback";
  message: string;
}

export interface StoryRecord {
  id: number;
  slug: string;
  title: string;
  summary: string;
  crispyTake: string[];
  whyItMatters: string;
  bullCase: string;
  bearCase: string;
  signalScore: number;
  body: string;
  category: StoryCategory;
  sourceName: string;
  sourceUrl: string;
  domain: string;
  author: string;
  readMinutes: number;
  coverVariant: CoverVariant;
  isFeatured: boolean;
  isBreaking: boolean;
  upvotes: number;
  fireCount: number;
  mindblownCount: number;
  bullishCount: number;
  skepticCount: number;
  commentCount: number;
  repoStats: RepoStats;
  imageUrl?: string | null;
  publishedAt: string;
  createdAt: string;
  myReactions?: ReactionKind[];
  hasBookmarked?: boolean;
}

export interface MarketSnapshot {
  id: number;
  symbol: string;
  name: string;
  price: number;
  changePct: number;
  kind: "crypto" | "tech" | "index";
  sparkline: number[];
  isLive: boolean;
  updatedAt: string;
}

export interface PollOption {
  label: string;
  votes: number;
}

export interface PollRecord {
  id: number;
  question: string;
  category: StoryCategory;
  options: PollOption[];
  totalVotes: number;
  myVoteIndex: number | null;
  createdAt: string;
}

export interface CommentNode {
  id: number;
  storyId: number;
  parentId: number | null;
  authorName: string;
  authorTag: string;
  stance: CommentStance;
  body: string;
  upvotes: number;
  createdAt: string;
  replies: CommentNode[];
}

export interface WatchlistConfig {
  topics: StoryCategory[];
  keywords: string[];
  updatedAt: string;
}
