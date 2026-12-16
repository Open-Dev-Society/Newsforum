import type { Metadata } from "next";
import { listRecentForumHighlights } from "@/db/repositories/comments";
import { listPolls } from "@/db/repositories/community";
import { listStories } from "@/db/repositories/stories";
import { resolveReadActorId } from "@/lib/auth-actor";
import { ForumClient } from "@/components/forum/ForumClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Debates",
  description: "Active community debates, stance-tagged replies, and live reader polls.",
};

export default async function ForumPage() {
  const readerId = await resolveReadActorId();
  const [polls, highlights, debatedStories] = await Promise.all([
    listPolls(readerId),
    listRecentForumHighlights(10),
    listStories({ sort: "discussed", limit: 10, readerId }),
  ]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <header className="border-b border-line pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-flame">
            Dear Localhost · Debate Directory
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink">
            Active Discussions &amp; Polls
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-muted max-w-md">
          Stance-tagged replies, live community polls, and the threads with the highest reply depth.
        </p>
      </header>

      <ForumClient
        initialPolls={polls}
        highlights={highlights}
        debatedStories={debatedStories}
      />
    </div>
  );
}
