"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, MessageCircle } from "lucide-react";
import { SourceMark } from "@/components/feed/Marks";
import type { getFeedHeadlines } from "@/db/queries";
import { formatRelativeTime } from "@/lib/utils";
import type { StoryRecord } from "@/types";

type Props = {
  initialHeadlines: Awaited<ReturnType<typeof getFeedHeadlines>>;
  thread: Pick<StoryRecord, "slug" | "title" | "commentCount"> | null;
};

export function BetweenIssues({ initialHeadlines, thread }: Props) {
  const [headlines, setHeadlines] = useState(initialHeadlines);

  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/sync?auto=1&preview=1", {
          signal: controller.signal,
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.headlines)) setHeadlines(data.headlines);
        }
      } catch {
        // Keep the server-rendered headlines while offline.
      }
    }
    const first = setTimeout(refresh, 1200);
    const timer = setInterval(refresh, 60_000);
    return () => {
      controller.abort();
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  return (
    <div id="wire" className="between-issues">
      <section aria-labelledby="home-feed">
        <div className="section-heading">
          <h2 id="home-feed">
            Live feed
            <span aria-hidden="true" />
          </h2>
          <Link className="archive-link" href="/feed">
            View all news
          </Link>
        </div>
        <div className="digest-list">
          {headlines.map((story) => (
            <Link key={story.slug} href={"/story/" + story.slug} className="digest-story">
              <span className="digest-logo">
                <SourceMark source={story.sourceName} />
              </span>
              <div>
                <span className="digest-meta">
                  {story.sourceName}
                  <span aria-hidden="true">·</span>
                  <time suppressHydrationWarning dateTime={story.publishedAt}>
                    {formatRelativeTime(story.publishedAt)}
                  </time>
                </span>
                <h3>{story.title}</h3>
              </div>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          ))}
          {!headlines.length && (
            <p className="py-5 text-muted">
              New headlines will appear here after the next feed update.
            </p>
          )}
        </div>
      </section>
      <section className="digest-aside" aria-labelledby="home-forum">
        <div className="section-heading">
          <h2 id="home-forum">Forum</h2>
          <Link className="archive-link" href="/forum">
            All discussions
          </Link>
        </div>
        <Link
          className="digest-thread"
          href={thread ? "/story/" + thread.slug + "#forum" : "/forum"}
        >
          <div className="thread-caption">
            <span>{thread ? "Most discussed" : "Open question"}</span>
            <Image src="/dispatch/conversation.svg" width={104} height={65} alt="" />
          </div>
          <h3>{thread?.title ?? "What are you building this week?"}</h3>
          <div className="thread-links">
            {thread && (
              <span>
                <MessageCircle size={15} aria-hidden="true" />
                {thread.commentCount} {thread.commentCount === 1 ? "reply" : "replies"}
              </span>
            )}
            <span>
              {thread ? "Join the discussion" : "Start a conversation"}{" "}
              <ArrowRight size={15} aria-hidden="true" />
            </span>
          </div>
        </Link>
      </section>
    </div>
  );
}
