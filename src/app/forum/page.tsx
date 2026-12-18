import type { Metadata } from "next";
import { getPolls, getRecentForumHighlights, getForumThreads } from "@/db/queries";
import { getReaderIdFromCookies } from "@/lib/reader";
import { ForumClient } from "@/components/forum/ForumClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Forum",
  description:
    "Ask a technical question, share an open-source project or join a discussion with other developers.",
};

export default async function ForumPage() {
  const readerId = await getReaderIdFromCookies();
  const [polls, highlights, threads, unanswered] = await Promise.all([
    getPolls(readerId),
    getRecentForumHighlights(10),
    getForumThreads(),
    getForumThreads(true),
  ]);

  return (
    <ForumClient
      initialPolls={polls}
      highlights={highlights}
      threads={threads}
      unanswered={unanswered}
    />
  );
}
