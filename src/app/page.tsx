import {
  getLastSyncInfo,
  getMarketSnapshots,
  getPolls,
  getRecentForumHighlights,
  getStories,
  getTopCommentPreviews,
  getWatchlist,
} from "@/db/queries";
import { getReaderIdFromCookies } from "@/lib/reader";
import { DiscoverClient } from "@/components/feed/DiscoverClient";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const readerId = getReaderIdFromCookies();
  const stories = getStories({ sort: "trending", limit: 80, readerId });
  const markets = getMarketSnapshots();
  const polls = getPolls(readerId);
  const watchlist = getWatchlist(readerId);
  const highlights = getRecentForumHighlights(6);
  const commentPreviews = getTopCommentPreviews();
  const syncInfo = getLastSyncInfo();

  return (
    <DiscoverClient
      initialStories={stories}
      initialMarkets={markets}
      initialPolls={polls}
      initialWatchlist={watchlist}
      initialHighlights={highlights}
      initialCommentPreviews={commentPreviews}
      initialLastSyncedAt={syncInfo.lastSyncedAt}
    />
  );
}
