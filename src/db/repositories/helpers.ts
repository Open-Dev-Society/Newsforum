import { eq, sql } from "drizzle-orm";
import type { User } from "@supabase/supabase-js";
import { getPgDb, isPostgresConfigured } from "@/db/pg";
import * as pgSchema from "@/db/pg/schema";
import { CATEGORY_STYLE } from "@/lib/constants";
import { computeStoryHotScore } from "@/lib/ranking";
import type {
  CoverVariant,
  ReactionKind,
  RepoStats,
  ScienceDiscipline,
  StoryCategory,
  StoryRecord,
} from "@/types";

const VALID_DISCIPLINES = new Set<ScienceDiscipline>([
  "physics",
  "chemistry",
  "math",
  "biology",
]);

export const VALID_TOPIC_SLUGS = new Set([
  "ai",
  "tech",
  "markets",
  "startups",
  "dev",
  "science",
]);

const TOPIC_NAME_BY_SLUG: Record<string, StoryCategory> = {
  ai: "AI",
  tech: "Tech",
  markets: "Markets",
  startups: "Startups",
  dev: "Dev",
  science: "Science",
};

export function isPostgresActive(): boolean {
  return isPostgresConfigured();
}

export function normalizeImageUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/&amp;|&#38;|&#x26;/gi, "&").trim();
  return cleaned || null;
}

export function toTopicSlug(category: string): string {
  const slug = category.trim().toLowerCase();
  return VALID_TOPIC_SLUGS.has(slug) ? slug : "tech";
}

export function topicNameFromSlug(slug: string): StoryCategory {
  return TOPIC_NAME_BY_SLUG[slug.toLowerCase()] ?? "Tech";
}

export function computeHotScore(
  voteScore: number,
  commentCount: number,
  publishedAtIso: string | Date,
  hnComments = 0
): number {
  return computeStoryHotScore({
    upvotes: voteScore,
    commentCount,
    publishedAt: publishedAtIso,
    hnComments,
  });
}

export function computeRankTier(reputationScore: number): string {
  if (reputationScore >= 2500) return "Community Legend";
  if (reputationScore >= 1000) return "Expert";
  if (reputationScore >= 350) return "Researcher";
  if (reputationScore >= 120) return "Analyst";
  if (reputationScore >= 25) return "Contributor";
  return "Observer";
}

/**
 * Ensures a row in `public.profiles` exists for the signed-in Supabase user
 * (covering accounts created via Google, GitHub, Magic Link, or Email).
 */
export async function ensureUserProfile(user: User): Promise<{
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  reputationScore: number;
  rankTier: string;
}> {
  const { db } = getPgDb();
  const existing = await db
    .select()
    .from(pgSchema.profiles)
    .where(eq(pgSchema.profiles.id, user.id))
    .limit(1);

  if (existing[0]) {
    const p = existing[0];
    return {
      id: p.id,
      username: p.username,
      displayName: p.displayName,
      avatarUrl: p.avatarUrl ?? null,
      reputationScore: p.reputationScore,
      rankTier: p.rankTier,
    };
  }

  const meta = user.user_metadata ?? {};
  const rawBase = String(
    meta.preferred_username ??
      meta.user_name ??
      meta.name ??
      user.email?.split("@")[0] ??
      "member"
  );
  let cleanBase = rawBase
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 18);
  if (cleanBase.length < 3) cleanBase = "kyber_user";

  const suffix = user.id.replace(/-/g, "").slice(0, 5);
  const username = `${cleanBase}_${suffix}`;
  const displayName = String(meta.full_name ?? meta.name ?? cleanBase).slice(0, 60);
  const avatarUrl = normalizeImageUrl(meta.avatar_url ?? meta.picture);

  await db
    .insert(pgSchema.profiles)
    .values({
      id: user.id,
      username,
      displayName,
      avatarUrl,
    })
    .onConflictDoNothing({ target: pgSchema.profiles.id });

  return {
    id: user.id,
    username,
    displayName,
    avatarUrl,
    reputationScore: 0,
    rankTier: "Observer",
  };
}

export async function resolveTopicId(category: string): Promise<number> {
  const { db } = getPgDb();
  const slug = toTopicSlug(category);
  const row = await db
    .select({ id: pgSchema.topics.id })
    .from(pgSchema.topics)
    .where(eq(pgSchema.topics.slug, slug))
    .limit(1);

  if (row[0]) return row[0].id;

  const style = CATEGORY_STYLE[topicNameFromSlug(slug)];
  const inserted = await db
    .insert(pgSchema.topics)
    .values({
      slug,
      name: topicNameFromSlug(slug),
      description: `${topicNameFromSlug(slug)} discussions and live coverage.`,
      accentHex: style?.accent ?? "#D94E28",
    })
    .onConflictDoNothing({ target: pgSchema.topics.slug })
    .returning({ id: pgSchema.topics.id });

  if (inserted[0]) return inserted[0].id;

  const fallback = await db
    .select({ id: pgSchema.topics.id })
    .from(pgSchema.topics)
    .limit(1);
  return fallback[0]?.id ?? 1;
}

export async function awardReputation(params: {
  recipientUserId: string | null;
  actorUserId: string | null;
  eventType: string;
  targetType: "post" | "comment" | "profile";
  targetId: number;
  delta: number;
  idempotencyKey: string;
}): Promise<void> {
  if (!params.recipientUserId || params.delta === 0) return;
  if (params.actorUserId && params.actorUserId === params.recipientUserId) return;

  const { db } = getPgDb();
  const inserted = await db
    .insert(pgSchema.reputationEvents)
    .values({
      recipientUserId: params.recipientUserId,
      actorUserId: params.actorUserId,
      eventType: params.eventType,
      targetType: params.targetType,
      targetId: params.targetId,
      delta: params.delta,
      idempotencyKey: params.idempotencyKey,
    })
    .onConflictDoNothing({ target: pgSchema.reputationEvents.idempotencyKey })
    .returning({ id: pgSchema.reputationEvents.id });

  if (!inserted[0]) return;

  const updated = await db
    .update(pgSchema.profiles)
    .set({
      reputationScore: sql`GREATEST(0, ${pgSchema.profiles.reputationScore} + ${params.delta})`,
    })
    .where(eq(pgSchema.profiles.id, params.recipientUserId))
    .returning({ reputationScore: pgSchema.profiles.reputationScore });

  if (updated[0]) {
    const nextTier = computeRankTier(updated[0].reputationScore);
    await db
      .update(pgSchema.profiles)
      .set({ rankTier: nextTier })
      .where(eq(pgSchema.profiles.id, params.recipientUserId));
  }
}

export function mapPgPostToStoryRecord(
  row: typeof pgSchema.posts.$inferSelect,
  topicSlug: string,
  myReactions: ReactionKind[] = [],
  hasBookmarked = false
): StoryRecord {
  const rawStats = (row.repoStatsJson ?? {}) as Record<string, unknown>;
  const legacyReactions = (rawStats.legacyReactions ?? {}) as Record<string, unknown>;
  const cleanedStats: RepoStats = {};
  if (typeof rawStats.stars === "number") cleanedStats.stars = rawStats.stars;
  if (typeof rawStats.forks === "number") cleanedStats.forks = rawStats.forks;
  if (typeof rawStats.language === "string") cleanedStats.language = rawStats.language;
  if (typeof rawStats.hnScore === "number") cleanedStats.hnScore = rawStats.hnScore;
  if (typeof rawStats.hnComments === "number") cleanedStats.hnComments = rawStats.hnComments;
  if (typeof rawStats.lobstersScore === "number")
    cleanedStats.lobstersScore = rawStats.lobstersScore;
  if (typeof rawStats.lobstersComments === "number")
    cleanedStats.lobstersComments = rawStats.lobstersComments;
  if (typeof rawStats.paperId === "string") cleanedStats.paperId = rawStats.paperId;
  if (typeof rawStats.hfUpvotes === "number") cleanedStats.hfUpvotes = rawStats.hfUpvotes;
  if (typeof rawStats.devReactions === "number")
    cleanedStats.devReactions = rawStats.devReactions;
  if (typeof rawStats.citedByCount === "number")
    cleanedStats.citedByCount = rawStats.citedByCount;
  if (
    typeof rawStats.scienceDiscipline === "string" &&
    VALID_DISCIPLINES.has(rawStats.scienceDiscipline as ScienceDiscipline)
  ) {
    cleanedStats.scienceDiscipline = rawStats.scienceDiscipline as ScienceDiscipline;
  }

  const imageUrl = normalizeImageUrl(rawStats.imageUrl);
  if (imageUrl) cleanedStats.imageUrl = imageUrl;

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    crispyTake: Array.isArray(row.crispyTakeJson) ? row.crispyTakeJson : [],
    whyItMatters: row.whyItMatters,
    bullCase:
      row.bullCase ||
      "Reduces latency or unit cost immediately for production engineering teams.",
    bearCase:
      row.bearCase ||
      "Early-stage tooling risk; watch real-world reliability and total cost at scale.",
    signalScore: row.signalScore ?? 78,
    body: row.body,
    category: topicNameFromSlug(topicSlug),
    sourceName: row.sourceName,
    sourceUrl: row.sourceUrl,
    domain: row.domain,
    author: row.authorLabel || "Dear Localhost Desk",
    readMinutes: row.readMinutes,
    coverVariant: (row.coverVariant as CoverVariant) || "neural-orb",
    isFeatured: Boolean(row.isFeatured),
    isBreaking: Boolean(row.isBreaking),
    upvotes: row.upvoteCount,
    fireCount: Number(legacyReactions.fireCount ?? 0),
    mindblownCount: Number(legacyReactions.mindblownCount ?? 0),
    bullishCount: Number(legacyReactions.bullishCount ?? 0),
    skepticCount: Number(legacyReactions.skepticCount ?? 0),
    commentCount: row.commentCount,
    repoStats: cleanedStats,
    imageUrl,
    publishedAt:
      row.publishedAt instanceof Date
        ? row.publishedAt.toISOString()
        : String(row.publishedAt),
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
    myReactions,
    hasBookmarked,
  };
}
