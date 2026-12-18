export const resources = {
  feed: "Recent tech stories and source links",
  issues: "Newsletter editions, including labeled samples",
  discussions: "Forum threads ordered by latest activity",
} as const;
export type Resource = keyof typeof resources;
export type KeySummary = {
  id: string;
  name: string;
  suffix: string;
  createdAt: string;
  lastUsed: string | null;
};
export const rateLimit = 60;
export const maxKeys = 5;
