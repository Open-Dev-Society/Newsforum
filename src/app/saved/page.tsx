import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSavedStories, getWatchlist } from "@/db/queries";
import { getReaderIdFromCookies } from "@/lib/reader";
import { SavedClient } from "@/components/saved/SavedClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Saved",
  description: "Your bookmarked forum threads and tracked topics.",
};

export default async function SavedPage() {
  const readerId = await getReaderIdFromCookies();
  if (!readerId) redirect("/login?mode=signup&next=/saved");
  const items = await getSavedStories(readerId);
  const watchlist = await getWatchlist(readerId);

  return (
    <div className="shell space-y-7 pt-7 sm:pt-10">
      <header className="space-y-1.5">
        <h1 className="page-title">Saved</h1>
        <p className="text-sm text-muted sm:text-[15px]">
          Your reading list and the topics you follow.
        </p>
      </header>

      <SavedClient initialItems={items} initialWatchlist={watchlist} />
    </div>
  );
}
