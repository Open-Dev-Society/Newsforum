import {
  getLastSyncMetadata,
  getWatchlistForUser,
  listPolls,
} from "@/db/repositories/community";
import {
  listRecentForumHighlights,
  listTopCommentPreviews,
} from "@/db/repositories/comments";
import { listMarketSnapshots } from "@/db/repositories/markets";
import { listStories } from "@/db/repositories/stories";
import { resolveReadActorId } from "@/lib/auth-actor";
import { DiscoverClient } from "@/components/feed/DiscoverClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const readerId = await resolveReadActorId();
  const [stories, markets, polls, watchlist, highlights, commentPreviews, syncInfo] =
    await Promise.all([
      listStories({ sort: "trending", limit: 200, readerId }),
      listMarketSnapshots(),
      listPolls(readerId),
      getWatchlistForUser(readerId),
      listRecentForumHighlights(6),
      listTopCommentPreviews(),
      getLastSyncMetadata(),
    ]);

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
