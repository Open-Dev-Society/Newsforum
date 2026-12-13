"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CATEGORIES, CATEGORY_STYLE, STANCE_META } from "@/lib/constants";
import type { CommentStance, PollRecord, StoryCategory, StoryRecord } from "@/types";
import { cn, formatRelativeTime } from "@/lib/utils";
import { PollCard } from "@/components/polls/PollCard";
import { ArrowUp, ArrowUpRight, MessageSquare, Plus } from "lucide-react";

export function ForumClient({
  initialPolls,
  highlights,
  debatedStories,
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
  debatedStories: StoryRecord[];
}) {
  const [polls, setPolls] = useState<PollRecord[]>(initialPolls);
  const [stanceFilter, setStanceFilter] = useState<"All" | CommentStance>("All");
  const [showPollForm, setShowPollForm] = useState(false);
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
      const res = await fetch("/api/polls", {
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

  const filteredTakes =
    stanceFilter === "All"
      ? highlights
      : highlights.filter((h) => h.stance === stanceFilter);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Most Discussed Threads + Recent Stance Takes */}
      <div className="lg:col-span-8 space-y-8 min-w-0">
        {/* Recent Stance-Tagged Comments */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-ink">
              Recent Forum Replies
            </h2>
            <div className="flex items-center gap-1.5">
              {(["All", "Builder", "Skeptic", "Analyst"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStanceFilter(s)}
                  className={cn(
                    "px-2.5 py-1 rounded border font-mono text-[11px] transition-colors",
                    stanceFilter === s
                      ? "bg-ink text-canvas border-ink font-semibold"
                      : "bg-surface border-line text-muted hover:text-ink"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-line bg-surface divide-y divide-line shadow-wire">
            {filteredTakes.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted">
                No replies recorded for this stance yet.
              </div>
            ) : (
              filteredTakes.map((h) => (
                <div key={h.commentId} className="p-4 space-y-2 hover:bg-canvas/70 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-ink">
                        @{h.authorName}
                      </span>
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded border font-mono text-[10px] font-medium",
                          STANCE_META[h.stance].badge
                        )}
                      >
                        {h.stance}
                      </span>
                      <span className="font-mono text-[11px] text-subtle">
                        {h.authorTag}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px] text-subtle">
                      <span>▲ {h.upvotes}</span>
                      <span>{formatRelativeTime(h.createdAt)}</span>
                    </div>
                  </div>

                  <p className="text-sm text-ink leading-relaxed">“{h.body}”</p>

                  <Link
                    href={`/story/${h.storySlug}#forum`}
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-flame hover:underline"
                  >
                    <span>Thread: {h.storyTitle}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Thread Depth Table */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-ink">
            Threads Ranked by Reply Count
          </h2>
          <div className="rounded-lg border border-line bg-surface divide-y divide-line shadow-wire overflow-hidden">
            {debatedStories.map((story, idx) => (
              <Link
                key={story.id}
                href={`/story/${story.slug}#forum`}
                className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-canvas transition-colors group"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="font-mono text-xs text-subtle pt-0.5 w-5 text-right shrink-0">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 font-mono text-[10px]">
                      <span
                        className="px-1.5 py-0.5 rounded font-semibold"
                        style={{
                          backgroundColor: CATEGORY_STYLE[story.category].softBg,
                          color: CATEGORY_STYLE[story.category].accent,
                        }}
                      >
                        {story.category}
                      </span>
                      <span className="text-subtle">{story.sourceName}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-ink group-hover:text-flame truncate">
                      {story.title}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-3 font-mono text-xs text-muted shrink-0">
                  <span className="hidden sm:inline-flex items-center gap-1">
                    <ArrowUp className="w-3.5 h-3.5" />
                    {story.upvotes}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-ink">
                    <MessageSquare className="w-3.5 h-3.5 text-flame" />
                    {story.commentCount}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Right Column: Live Community Polls */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-ink">
            Community Polls
          </h2>
          <button
            type="button"
            onClick={() => setShowPollForm((p) => !p)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-line bg-surface text-xs font-semibold text-ink hover:border-line-strong"
          >
            <Plus className="w-3.5 h-3.5 text-flame" />
            <span>{showPollForm ? "Close" : "New Poll"}</span>
          </button>
        </div>

        {showPollForm && (
          <form
            onSubmit={createPoll}
            className="rounded-lg border border-line-strong bg-surface p-4 space-y-3"
          >
            <input
              type="text"
              required
              placeholder="Ask a technical or market question..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="w-full px-3 py-2 rounded border border-line bg-canvas text-xs text-ink focus:outline-none focus:border-ink"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as StoryCategory)}
              className="w-full px-3 py-2 rounded border border-line bg-canvas text-xs text-ink focus:outline-none focus:border-ink"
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
              placeholder="Option 1"
              value={opt1}
              onChange={(e) => setOpt1(e.target.value)}
              className="w-full px-3 py-1.5 rounded border border-line bg-canvas text-xs text-ink"
            />
            <input
              type="text"
              required
              placeholder="Option 2"
              value={opt2}
              onChange={(e) => setOpt2(e.target.value)}
              className="w-full px-3 py-1.5 rounded border border-line bg-canvas text-xs text-ink"
            />
            <input
              type="text"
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
              {creating ? "Creating..." : "Publish Poll"}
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
  );
}
