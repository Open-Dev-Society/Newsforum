"use client";
import { memberFetch, useMember } from "../auth/MemberProvider";

import React, { useState } from "react";
import Link from "next/link";
import { CATEGORIES, CATEGORY_STYLE, STANCE_META } from "@/lib/constants";
import type { CommentStance, PollRecord, StoryCategory } from "@/types";
import { cn, formatRelativeTime } from "@/lib/utils";
import { Avatar } from "../feed/Marks";
import { PollCard } from "@/components/polls/PollCard";
import { WeeklySignup } from "../publication/Newsletter";
import { TopicRail } from "../publication/TopicRail";
import { CommunityHeader } from "../publication/CommunityHeader";
import type { getForumThreads } from "@/db/queries";
import {
  MessageSquare,
  Plus,
  ArrowRight,
  Search,
  X,
  MessagesSquare,
  CircleHelp,
  ArrowUpCircle,
} from "lucide-react";

export function ForumClient({
  initialPolls,
  highlights,
  threads,
  unanswered,
}: {
  initialPolls: PollRecord[];
  highlights: Array<{
    commentId: number;
    authorName: string;
    authorTag: string;
    stance: CommentStance;
    body: string;
    upvotes: number;
    createdAt: string;
    storyTitle: string;
    storySlug: string;
    category: StoryCategory;
  }>;
  threads: Awaited<ReturnType<typeof getForumThreads>>;
  unanswered: Awaited<ReturnType<typeof getForumThreads>>;
}) {
  const { username, requireLogin } = useMember();
  const [polls, setPolls] = useState<PollRecord[]>(initialPolls);
  const [stanceFilter, setStanceFilter] = useState<"All" | CommentStance>("All");
  const [showPollForm, setShowPollForm] = useState(false);
  React.useEffect(() => {
    if (username && location.hash === "#new-poll") {
      history.replaceState(null, "", location.pathname + location.search);
      setShowPollForm(true);
      document.getElementById("reader-polls")?.scrollIntoView();
    }
  }, [username]);
  const [question, setQuestion] = useState("");
  const [category, setCategory] = useState<StoryCategory>("AI");
  const [opt1, setOpt1] = useState("");
  const [opt2, setOpt2] = useState("");
  const [opt3, setOpt3] = useState("");
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState("");

  const createPoll = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setCreating(true);
    try {
      const res = await memberFetch("/api/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          question,
          category,
          options: [opt1, opt2, opt3].filter((o) => o.trim()),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create poll.");

      const listRes = await fetch("/api/polls");
      if (listRes.ok) {
        const listData = await listRes.json();
        setPolls(listData.polls || []);
      }
      setQuestion("");
      setOpt1("");
      setOpt2("");
      setOpt3("");
      setShowPollForm(false);
    } catch (error: unknown) {
      setErr(error instanceof Error ? error.message : "Failed to create poll.");
    } finally {
      setCreating(false);
    }
  };

  const [topic, setTopic] = useState<StoryCategory | "All">("All");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const matches = (category: string, text: string) =>
    (topic === "All" || category === topic) &&
    text.toLowerCase().includes(query.trim().toLowerCase());
  const filteredTakes = highlights.filter(
    (h) =>
      (stanceFilter === "All" || h.stance === stanceFilter) &&
      matches(h.category, [h.storyTitle, h.body, h.authorName].join(" ")),
  );
  function clearFilters() {
    setQuery("");
    setTopic("All");
    setStanceFilter("All");
  }

  const tabs = ["Active", "Unanswered", "Top replies"] as const;
  const [view, setView] = useState<(typeof tabs)[number]>("Active");
  const [limit, setLimit] = useState(12);
  const list = (view === "Unanswered" ? unanswered : threads).filter((t) =>
    matches(t.category, [t.title, t.summary, t.author, t.lastAuthor, t.lastReply].join(" ")),
  );
  const compose = () => window.dispatchEvent(new Event("openforum:compose"));

  return (
    <>
      <CommunityHeader title="Forum" section="forum">
        <button className="new-discussion" onClick={compose}>
          <Plus size={16} />
          New post
        </button>
        <a href="#reader-polls" className="poll-jump">
          <span className="hidden min-[375px]:inline">Reader&nbsp;</span>Polls ↓
        </a>
        <Link href="/feed" className="archive-link">
          Live feed
        </Link>
      </CommunityHeader>
      <div className="shell community-layout forum-layout">
        <div className="forum-signup">
          <WeeklySignup />
        </div>
        <div className="community-main">
          <div className="desk-toolbar">
            <div
              role="group"
              aria-label="Forum views"
              className="flex h-14 gap-4 sm:h-[60px] sm:gap-6"
            >
              {tabs.map((tab, index) => {
                const Icon = [MessagesSquare, CircleHelp, ArrowUpCircle][index];
                return (
                  <button
                    key={tab}
                    className="feed-tab"
                    aria-pressed={tab === view}
                    onClick={() => {
                      setView(tab);
                      setLimit(12);
                    }}
                  >
                    <Icon size={16} aria-hidden="true" />
                    {tab}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              aria-label="Search discussions"
              aria-expanded={searchOpen}
              className="icon-btn"
              onClick={() => {
                setSearchOpen(!searchOpen);
                setQuery("");
              }}
            >
              {searchOpen ? <X size={18} /> : <Search size={18} />}
            </button>
          </div>
          <TopicRail
            topic={topic}
            onSelect={(value) => {
              if (value !== "My Topics") {
                setTopic(value);
                setLimit(12);
              }
            }}
          />
          {searchOpen && (
            <input
              type="search"
              autoFocus
              className="field my-4 w-full"
              aria-label="Search forum"
              placeholder="Search discussions and replies"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          {view !== "Top replies" ? (
            <section aria-label="Discussions" className="divide-y divide-line">
              {list.slice(0, limit).map((thread, index) => {
                const person = thread.lastAuthor || thread.author;
                const community = thread.source === "Community";
                return (
                  <React.Fragment key={thread.slug}>
                    <Link
                      className="forum-thread"
                      href={"/story/" + thread.slug + (community ? "" : "#forum")}
                    >
                      <div className="thread-person">
                        <Avatar name={person} />
                      </div>
                      <div className="thread-content">
                        <div className="story-meta">
                          <span className="font-semibold text-ink">{person}</span>
                          <span>
                            {thread.lastAuthor ? "replied" : "posted"}{" "}
                            <time dateTime={thread.activity} suppressHydrationWarning>
                              {formatRelativeTime(thread.activity)}
                            </time>
                          </span>
                          <span
                            className="topic-label"
                            style={{
                              color: CATEGORY_STYLE[thread.category as StoryCategory]?.accent,
                              background: CATEGORY_STYLE[thread.category as StoryCategory]?.softBg,
                            }}
                          >
                            {thread.category}
                          </span>
                        </div>
                        <h2 className="thread-title">{thread.title}</h2>
                        <p className="story-excerpt">{thread.lastReply || thread.summary}</p>
                        <div className="thread-action">
                          <MessageSquare size={15} aria-hidden="true" />
                          {thread.count
                            ? thread.count + (thread.count === 1 ? " reply" : " replies")
                            : "Be the first to reply"}
                          <ArrowRight size={16} className="ms-auto" aria-hidden="true" />
                        </div>
                      </div>
                    </Link>
                    {index === Math.min(list.length, 3) - 1 && (
                      <div className="forum-mobile-signup">
                        <WeeklySignup />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
              {!list.length && (
                <div className="forum-mobile-signup">
                  <WeeklySignup />
                </div>
              )}
              {!list.length && (topic !== "All" || query.trim()) ? (
                <div className="py-10 text-center">
                  <h2 className="section-title">No matching discussions</h2>
                  <button className="section-link mt-3" onClick={clearFilters}>
                    Clear filters
                  </button>
                </div>
              ) : (
                !list.length && (
                  <div className="py-12 text-center">
                    <h2 className="font-serif text-2xl font-semibold">
                      {view === "Unanswered"
                        ? "No posts waiting for a reply"
                        : "Start the first discussion"}
                    </h2>
                    <p className="mt-2 text-sm text-muted">
                      Ask about a bug, a design decision or a tool you’re trying.
                    </p>
                    <button className="new-discussion mt-5" onClick={compose}>
                      Start a discussion
                    </button>
                  </div>
                )
              )}
              {list.length > limit && (
                <button className="more-stories mt-5" onClick={() => setLimit(limit + 12)}>
                  Show more discussions
                </button>
              )}
            </section>
          ) : (
            <section aria-label="Top replies" className="space-y-4 pt-5">
              <div className="forum-mobile-signup">
                <WeeklySignup />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(["All", "Builder", "Skeptic", "Analyst", "Member"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={stanceFilter === s}
                    onClick={() => setStanceFilter(s)}
                    className={cn(
                      "px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors",
                      stanceFilter === s
                        ? "bg-flame-soft text-flame border-flame/30 font-semibold"
                        : "bg-surface border-line text-muted hover:text-ink",
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="divide-y divide-line">
                {filteredTakes.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted">
                    <p>No replies match these filters.</p>
                    <button className="section-link mt-2" onClick={clearFilters}>
                      Clear filters
                    </button>
                  </div>
                ) : (
                  filteredTakes.map((h) => (
                    <div key={h.commentId} className="py-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Avatar name={h.authorName} />
                          <span className="text-sm font-semibold text-ink">{h.authorName}</span>
                          <span
                            className={cn(
                              "px-1.5 py-0.5 rounded border text-[11px] font-medium",
                              STANCE_META[h.stance].badge,
                            )}
                          >
                            {h.stance}
                          </span>
                          <span className="text-[11px] text-subtle">{h.authorTag}</span>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-subtle">
                          <span>▲ {h.upvotes}</span>
                          <span>{formatRelativeTime(h.createdAt)}</span>
                        </div>
                      </div>

                      <p className="text-[15px] text-ink leading-relaxed">{h.body}</p>

                      <Link
                        href={`/story/${h.storySlug}#forum`}
                        className="inline-flex items-center gap-1 text-[13px] text-flame hover:underline"
                      >
                        <span>{h.storyTitle}</span>
                      </Link>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}
        </div>
        <aside id="reader-polls" className="community-side space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Reader polls</h2>
            <button
              type="button"
              onClick={() => {
                if (requireLogin("#new-poll")) setShowPollForm((p) => !p);
              }}
              className="section-link inline-flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              <span>{showPollForm ? "Close" : "New poll"}</span>
            </button>
          </div>

          {showPollForm && (
            <form
              onSubmit={createPoll}
              className="rounded-2xl border border-line bg-surface p-4 space-y-3"
            >
              <input
                type="text"
                required
                aria-label="Poll question"
                placeholder="Ask the community a question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className="w-full px-3 py-2 rounded border border-line bg-canvas text-xs text-ink focus:outline-none focus:border-flame"
              />
              <select
                aria-label="Poll topic"
                value={category}
                onChange={(e) => setCategory(e.target.value as StoryCategory)}
                className="w-full px-3 py-2 rounded border border-line bg-canvas text-xs text-ink focus:outline-none focus:border-flame"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                aria-label="Option 1"
                placeholder="Option 1"
                value={opt1}
                onChange={(e) => setOpt1(e.target.value)}
                className="w-full px-3 py-1.5 rounded border border-line bg-canvas text-xs text-ink"
              />
              <input
                type="text"
                required
                aria-label="Option 2"
                placeholder="Option 2"
                value={opt2}
                onChange={(e) => setOpt2(e.target.value)}
                className="w-full px-3 py-1.5 rounded border border-line bg-canvas text-xs text-ink"
              />
              <input
                type="text"
                aria-label="Option 3"
                placeholder="Option 3 (optional)"
                value={opt3}
                onChange={(e) => setOpt3(e.target.value)}
                className="w-full px-3 py-1.5 rounded border border-line bg-canvas text-xs text-ink"
              />
              {err && <p className="text-xs text-delta-down">{err}</p>}
              <button
                type="submit"
                disabled={creating}
                className="w-full py-2 rounded bg-flame text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60"
              >
                {creating ? "Creating..." : "Publish poll"}
              </button>
            </form>
          )}

          <div className="space-y-4">
            {polls.map((poll) => (
              <PollCard key={poll.id} initialPoll={poll} />
            ))}
          </div>
        </aside>
      </div>
    </>
  );
}
