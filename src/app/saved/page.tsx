import type { Metadata } from "next";
import { getSavedStories, getWatchlist } from "@/db/queries";
import { getReaderIdFromCookies } from "@/lib/reader";
import { SavedClient } from "@/components/saved/SavedClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Saved",
  description: "Your bookmarked forum threads and tracked topics.",
};

export default function SavedPage() {
  const readerId = getReaderIdFromCookies();
  const items = getSavedStories(readerId);
  const watchlist = getWatchlist(readerId);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <header className="border-b border-line pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-flame">
            Kyber · Personal Queue
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink">
            Saved Threads &amp; Tracked Topics
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-muted max-w-md">
          Manage the topics powering your “My Topics” feed filter and revisit bookmarked discussions.
        </p>
      </header>

      <SavedClient initialItems={items} initialWatchlist={watchlist} />
    </div>
  );
}
