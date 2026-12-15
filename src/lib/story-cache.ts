import type { StoryRecord } from "@/types";

const STORAGE_KEY = "kyber:story-cache-v1";
const MAX_CACHED_STORIES = 60;

export function cacheStoriesInBrowser(stories: StoryRecord[]): void {
  if (typeof window === "undefined" || stories.length === 0) return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const existing: Record<string, StoryRecord> = raw ? JSON.parse(raw) : {};
    for (const story of stories) {
      if (story?.slug) {
        existing[story.slug] = story;
      }
    }
    const entries = Object.entries(existing);
    if (entries.length > MAX_CACHED_STORIES) {
      entries.sort(
        (a, b) =>
          new Date(b[1].publishedAt || 0).getTime() -
          new Date(a[1].publishedAt || 0).getTime()
      );
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(Object.fromEntries(entries.slice(0, MAX_CACHED_STORIES)))
      );
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
    }
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

export function getCachedStoryFromBrowser(slug: string): StoryRecord | null {
  if (typeof window === "undefined" || !slug) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, StoryRecord>;
    return parsed[slug] ?? null;
  } catch {
    return null;
  }
}
