export const HOT_GRAVITY = 1.5;
export const HOT_BASE_AGE_HOURS = 24;

/**
 * Computes a multi-day trending score so the genuinely highest-voted
 * stories over the active 48-72h cycle lead the feed while week-old
 * stories still gradually decay.
 */
export function computeStoryHotScore(params: {
  upvotes: number;
  commentCount: number;
  publishedAt: string | Date;
  hnComments?: number;
  nowMs?: number;
}): number {
  const ts =
    params.publishedAt instanceof Date
      ? params.publishedAt.getTime()
      : new Date(params.publishedAt).getTime();
  const refNow = params.nowMs ?? Date.now();
  const ageHours = Number.isNaN(ts) ? 24 : Math.max(0, (refNow - ts) / 3_600_000);
  const discussionBonus =
    Math.min(Math.max(params.commentCount, 0), 50) * 1.5 +
    Math.min(Math.max(params.hnComments ?? 0, 0), 400) * 0.15;
  const base = Math.max(params.upvotes, 0) + discussionBonus + 1;
  return Number((base / Math.pow(ageHours + HOT_BASE_AGE_HOURS, HOT_GRAVITY)).toFixed(4));
}
