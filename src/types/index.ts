export type StoryCategory =
  | "AI"
  | "Tech"
  | "Markets"
  | "Startups"
  | "Dev"
  | "Science";

export type ScienceDiscipline = "physics" | "chemistry" | "math" | "biology";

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
  scienceDiscipline?: ScienceDiscipline;
  citedByCount?: number;
  imageUrl?: string;
}

export interface SyncSourceStatus {
  source: string;
  label: string;
  count: number;
  status: "ok" | "fallback";
  message: string;
}

export interface NormalizedLiveStory {
  title: string;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  author: string;
  category: StoryCategory;
  upvotes: number;
  repoStats: RepoStats;
  publishedAt: string;
  bullets?: string[];
  bodyText?: string;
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

export type MarketChartRange = "1d" | "7d" | "30d" | "90d" | "1y";

export interface MarketAssetItem {
  symbol: string;
  name: string;
  kind: "crypto" | "tech";
  coingeckoId?: string;
  rank?: number;
  image?: string | null;
  price: number;
  change1h?: number | null;
  change24h: number;
  change7d?: number | null;
  high24h?: number | null;
  low24h?: number | null;
  marketCap?: number | null;
  volume24h?: number | null;
  circulatingSupply?: number | null;
  ath?: number | null;
  athChangePct?: number | null;
  fiftyTwoWeekHigh?: number | null;
  fiftyTwoWeekLow?: number | null;
  sparkline: number[];
  sourceLabel: string;
  isLive: boolean;
  updatedAt: string;
}

export interface MarketOverviewSummary {
  totalCryptoMarketCap: number;
  totalCryptoVolume24h: number;
  btcDominancePct: number | null;
  advancers: number;
  decliners: number;
  cryptoCount: number;
  equityCount: number;
}

export interface MarketReportDetail {
  asset: MarketAssetItem;
  range: MarketChartRange;
  points: Array<{ timestamp: number; price: number }>;
  stats: {
    open: number;
    high: number;
    low: number;
    avgPrice: number;
    periodReturnPct: number;
    volatilityPct: number;
  };
  analysis: {
    regime: "Bullish Momentum" | "Range-Bound" | "Pullback / Consolidation";
    summary: string;
    keyLevels: string[];
    highlights: string[];
  };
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
