"use client";

import React, { useMemo, useRef, useState } from "react";
import { COMMENT_STANCES, STANCE_META } from "@/lib/constants";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { CommentNode, CommentStance } from "@/types";
import { ArrowUp, CornerDownRight, MessageSquare, MinusSquare, PlusSquare, Send } from "lucide-react";

function flattenNodes(nodes: CommentNode[]): CommentNode[] {
  const out: CommentNode[] = [];
  for (const n of nodes) {
    out.push(n);
    if (n.replies.length > 0) {
      out.push(...flattenNodes(n.replies));
    }
  }
  return out;
}

function countSubtree(node: CommentNode): number {
  return 1 + node.replies.reduce((sum, r) => sum + countSubtree(r), 0);
}

function CommentBranch({
  node,
  depth = 0,
  replyTargetId,
  onToggleReply,
  onUpvote,
  onSubmitInlineReply,
  upvotedIds,
}: {
  node: CommentNode;
  depth?: number;
  replyTargetId: number | null;
  onToggleReply: (id: number | null) => void;
  onUpvote: (id: number) => void;
  onSubmitInlineReply: (
    parentId: number,
    payload: { authorName: string; authorTag: string; stance: CommentStance; body: string }
  ) => Promise<void>;
  upvotedIds: Set<number>;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [authorName, setAuthorName] = useState("");
  const [authorTag, setAuthorTag] = useState("Engineer");
  const [stance, setStance] = useState<CommentStance>("Builder");
  const [replyBody, setReplyBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [err, setErr] = useState("");

  const isReplyingHere = replyTargetId === node.id;
  const totalInBranch = useMemo(() => countSubtree(node), [node]);
  const hasVoted = upvotedIds.has(node.id);

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setPosting(true);
    try {
      await onSubmitInlineReply(node.id, {
        authorName,
        authorTag,
        stance,
        body: replyBody,
      });
      setReplyBody("");
      onToggleReply(null);
    } catch (error: unknown) {
      setErr(error instanceof Error ? error.message : "Could not post reply.");
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className={cn("relative", depth > 0 && "pl-3.5 sm:pl-5")}>
      <div
        className={cn(
          "rounded-md border border-line bg-surface p-3.5 sm:p-4 space-y-2.5 transition-colors",
          collapsed && "bg-canvas"
        )}
      >
        {/* Comment Meta Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand thread branch" : "Collapse thread branch"}
              className="text-subtle hover:text-ink transition-colors"
            >
              {collapsed ? (
                <PlusSquare className="w-3.5 h-3.5" />
              ) : (
                <MinusSquare className="w-3.5 h-3.5" />
              )}
            </button>

            <span className="w-6 h-6 rounded-full bg-surface-2 border border-line flex items-center justify-center font-mono text-[10px] font-bold text-ink shrink-0">
              {node.authorName.slice(0, 2).toUpperCase()}
            </span>

            <span className="font-mono text-xs font-semibold text-ink">
              @{node.authorName}
            </span>

            <span
              className={cn(
                "px-1.5 py-0.5 rounded border font-mono text-[10px] font-medium",
                STANCE_META[node.stance].badge
              )}
            >
              {node.stance}
            </span>

            {node.authorTag && (
              <span className="font-mono text-[11px] text-subtle">{node.authorTag}</span>
            )}

            {collapsed && (
              <span className="font-mono text-[11px] text-flame">
                [{totalInBranch} {totalInBranch === 1 ? "reply" : "replies"} collapsed]
              </span>
            )}
          </div>

          <span className="font-mono text-[11px] text-subtle">
            {formatRelativeTime(node.createdAt)}
          </span>
        </div>

        {/* Body & Actions */}
        {!collapsed && (
          <>
            <p className="text-sm text-ink leading-relaxed whitespace-pre-line">{node.body}</p>

            <div className="flex items-center gap-4 pt-0.5">
              <button
                type="button"
                onClick={() => onUpvote(node.id)}
                disabled={hasVoted}
                className={cn(
                  "inline-flex items-center gap-1 font-mono text-[11px] transition-colors",
                  hasVoted
                    ? "text-flame font-semibold"
                    : "text-muted hover:text-ink"
                )}
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>{node.upvotes}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleReply(isReplyingHere ? null : node.id)}
                className={cn(
                  "inline-flex items-center gap-1 font-mono text-[11px] transition-colors",
                  isReplyingHere ? "text-flame font-semibold" : "text-muted hover:text-ink"
                )}
              >
                <CornerDownRight className="w-3.5 h-3.5" />
                <span>{isReplyingHere ? "Cancel" : "Reply"}</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Inline Nested Reply Box */}
      {!collapsed && isReplyingHere && (
        <form
          onSubmit={handleReplySubmit}
          className="mt-2.5 ml-3.5 sm:ml-5 p-3.5 rounded-md border border-line-strong bg-surface-2 space-y-2.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              required
              placeholder="Handle (e.g. alex_dev)"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-line bg-surface text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
            />
            <input
              type="text"
              placeholder="Role (e.g. Systems)"
              value={authorTag}
              onChange={(e) => setAuthorTag(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-line bg-surface text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
            />
            <select
              value={stance}
              onChange={(e) => setStance(e.target.value as CommentStance)}
              className="px-2.5 py-1.5 rounded border border-line bg-surface text-xs text-ink focus:outline-none focus:border-ink"
            >
              {COMMENT_STANCES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={2}
            required
            placeholder={`Reply directly to @${node.authorName}...`}
            value={replyBody}
            onChange={(e) => setReplyBody(e.target.value)}
            className="w-full px-3 py-2 rounded border border-line bg-surface text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
          />
          {err && <p className="text-xs text-delta-down">{err}</p>}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={posting}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-flame text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60"
            >
              <Send className="w-3 h-3" />
              <span>{posting ? "Posting..." : "Post Reply"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Nested Replies with Clickable Vertical Guide Line */}
      {!collapsed && node.replies.length > 0 && (
        <div className="relative mt-2.5 space-y-2.5">
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Collapse thread guide"
            title="Click to collapse this branch"
            className="absolute left-1 sm:left-1.5 top-0 bottom-0 w-2 group flex justify-center cursor-pointer"
          >
            <span className="w-[2px] h-full bg-line group-hover:bg-flame transition-colors rounded-full" />
          </button>

          {node.replies.map((reply) => (
            <CommentBranch
              key={reply.id}
              node={reply}
              depth={depth + 1}
              replyTargetId={replyTargetId}
              onToggleReply={onToggleReply}
              onUpvote={onUpvote}
              onSubmitInlineReply={onSubmitInlineReply}
              upvotedIds={upvotedIds}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function CommentThread({
  storyId,
  initialComments,
}: {
  storyId: number;
  initialComments: CommentNode[];
}) {
  const [comments, setComments] = useState<CommentNode[]>(initialComments);
  const [stanceFilter, setStanceFilter] = useState<"All" | CommentStance>("All");
  const [sortOrder, setSortOrder] = useState<"top" | "newest">("top");
  const [replyTargetId, setReplyTargetId] = useState<number | null>(null);
  const [upvotedIds, setUpvotedIds] = useState<Set<number>>(new Set());

  const [authorName, setAuthorName] = useState("");
  const [authorTag, setAuthorTag] = useState("Engineer");
  const [stance, setStance] = useState<CommentStance>("Builder");
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const allNodes = useMemo(() => flattenNodes(comments), [comments]);

  const topBuilder = useMemo(
    () =>
      allNodes
        .filter((c) => c.stance === "Builder")
        .sort((a, b) => b.upvotes - a.upvotes)[0] ?? null,
    [allNodes]
  );

  const topSkeptic = useMemo(
    () =>
      allNodes
        .filter((c) => c.stance === "Skeptic")
        .sort((a, b) => b.upvotes - a.upvotes)[0] ?? null,
    [allNodes]
  );

  const jumpToComposerWithStance = (nextStance: CommentStance) => {
    setStance(nextStance);
    setTimeout(() => composerRef.current?.focus(), 20);
  };

  const stanceTally = useMemo(() => {
    const counts: Record<CommentStance, number> = {
      Builder: 0,
      Skeptic: 0,
      Analyst: 0,
      Member: 0,
    };
    for (const c of allNodes) {
      counts[c.stance] = (counts[c.stance] ?? 0) + 1;
    }
    return counts;
  }, [allNodes]);

  const refreshComments = async () => {
    const fresh = await fetch(`/api/comments?storyId=${storyId}`, { cache: "no-store" });
    if (fresh.ok) {
      const data = await fresh.json();
      setComments(data.comments ?? []);
    }
  };

  const handleRootSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setPosting(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyId,
          parentId: null,
          authorName,
          authorTag,
          stance,
          body,
        }),
      });
      if (res.status === 401) {
        window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + "#forum")}`;
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not post comment.");
      await refreshComments();
      setBody("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to post.");
    } finally {
      setPosting(false);
    }
  };

  const handleInlineReply = async (
    parentId: number,
    payload: { authorName: string; authorTag: string; stance: CommentStance; body: string }
  ) => {
    const res = await fetch("/api/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storyId,
        parentId,
        ...payload,
      }),
    });
    if (res.status === 401) {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + "#forum")}`;
      return;
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Could not post reply.");
    await refreshComments();
  };

  const handleUpvoteComment = async (commentId: number) => {
    if (upvotedIds.has(commentId)) return;
    setUpvotedIds((prev) => new Set(prev).add(commentId));

    const incrementInTree = (nodes: CommentNode[]): CommentNode[] =>
      nodes.map((n) => ({
        ...n,
        upvotes: n.id === commentId ? n.upvotes + 1 : n.upvotes,
        replies: incrementInTree(n.replies),
      }));

    setComments((prev) => incrementInTree(prev));

    try {
      const res = await fetch("/api/comments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commentId }),
      });
      if (res.status === 401) {
        window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + "#forum")}`;
      }
    } catch {
      // Keep optimistic state cleanly.
    }
  };

  const visibleComments = useMemo(() => {
    const base =
      stanceFilter === "All"
        ? comments
        : comments.filter((c) => c.stance === stanceFilter);
    return [...base].sort((a, b) =>
      sortOrder === "newest"
        ? new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        : b.upvotes - a.upvotes
    );
  }, [comments, stanceFilter, sortOrder]);

  return (
    <section id="forum" className="space-y-5">
      {/* Header + Stance Tally */}
      <div className="rounded-lg border border-line bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-flame" />
            <h2 className="text-base font-bold text-ink">
              Thread Discussion ({allNodes.length})
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-subtle">Sort:</span>
            {(["top", "newest"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSortOrder(mode)}
                className={cn(
                  "px-2.5 py-1 rounded text-xs font-medium border transition-colors",
                  sortOrder === mode
                    ? "bg-ink text-canvas border-ink font-semibold"
                    : "bg-canvas border-line text-muted hover:text-ink"
                )}
              >
                {mode === "top" ? "Top Voted" : "Newest"}
              </button>
            ))}
          </div>
        </div>

        {/* Debate Stance Balance Bar */}
        {allNodes.length > 0 && (
          <div className="flex h-1.5 w-full rounded-full overflow-hidden bg-surface-2">
            {COMMENT_STANCES.map((st) => {
              const pct = Math.round((stanceTally[st] / allNodes.length) * 100);
              if (pct <= 0) return null;
              return (
                <div
                  key={st}
                  title={`${st}: ${pct}%`}
                  className={cn("h-full transition-all", STANCE_META[st].dot)}
                  style={{ width: `${pct}%` }}
                />
              );
            })}
          </div>
        )}

        {/* Real Comment Stance Distribution */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStanceFilter("All")}
            className={cn(
              "px-2.5 py-1 rounded-md border font-mono text-[11px] font-medium transition-colors",
              stanceFilter === "All"
                ? "bg-ink text-canvas border-ink"
                : "bg-canvas border-line text-muted hover:text-ink"
            )}
          >
            All ({allNodes.length})
          </button>
          {COMMENT_STANCES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStanceFilter(st)}
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono text-[11px] font-medium transition-colors",
                stanceFilter === st
                  ? "bg-ink text-canvas border-ink"
                  : "bg-canvas border-line text-muted hover:text-ink"
              )}
            >
              <span className={cn("w-1.5 h-1.5 rounded-full", STANCE_META[st].dot)} />
              <span>
                {st} ({stanceTally[st]})
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Real Community Perspectives (Only shown when actual stance replies exist) */}
      {(topBuilder || topSkeptic) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {topBuilder ? (
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                <span className="font-semibold uppercase tracking-[0.14em] text-delta-up">
                  Top Builder Take
                </span>
                <span className="text-subtle tabular-nums">
                  @{topBuilder.authorName} · ▲ {topBuilder.upvotes}
                </span>
              </div>
              <p className="text-xs text-ink leading-relaxed line-clamp-3">
                “{topBuilder.body}”
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => jumpToComposerWithStance("Builder")}
              className="rounded-lg border border-dashed border-line-strong bg-surface/60 p-4 text-left hover:border-emerald-500/50 transition-colors space-y-1"
            >
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-delta-up">
                + Add Builder Take
              </div>
              <p className="text-xs text-muted">
                No Builder perspective yet. Share implementation notes or benchmarks.
              </p>
            </button>
          )}

          {topSkeptic ? (
            <div className="rounded-lg border border-red-500/25 bg-red-500/5 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                <span className="font-semibold uppercase tracking-[0.14em] text-delta-down">
                  Top Skeptic Counterpoint
                </span>
                <span className="text-subtle tabular-nums">
                  @{topSkeptic.authorName} · ▲ {topSkeptic.upvotes}
                </span>
              </div>
              <p className="text-xs text-ink leading-relaxed line-clamp-3">
                “{topSkeptic.body}”
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => jumpToComposerWithStance("Skeptic")}
              className="rounded-lg border border-dashed border-line-strong bg-surface/60 p-4 text-left hover:border-red-500/50 transition-colors space-y-1"
            >
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-delta-down">
                + Add Skeptic Counterpoint
              </div>
              <p className="text-xs text-muted">
                No Skeptic challenge yet. Question assumptions, costs, or trade-offs.
              </p>
            </button>
          )}
        </div>
      )}

      {/* Primary Composer */}
      <form
        onSubmit={handleRootSubmit}
        className="rounded-lg border border-line bg-surface p-4 sm:p-5 space-y-3.5 shadow-wire"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-subtle">
            Join the Debate
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Choose stance">
            {COMMENT_STANCES.map((st) => {
              const active = stance === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStance(st)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono text-[11px] font-medium transition-colors",
                    active
                      ? "bg-ink text-canvas border-ink font-semibold"
                      : "bg-canvas border-line text-muted hover:text-ink"
                  )}
                >
                  <span className={cn("w-1.5 h-1.5 rounded-full", STANCE_META[st].dot)} />
                  <span>{st}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            required
            placeholder="Your handle (e.g. priya_k)"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            className="px-3 py-2 rounded-md bg-canvas border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
          />
          <input
            type="text"
            placeholder="Role / stack (e.g. ML Infra)"
            value={authorTag}
            onChange={(e) => setAuthorTag(e.target.value)}
            className="px-3 py-2 rounded-md bg-canvas border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
          />
        </div>

        <textarea
          ref={composerRef}
          rows={3}
          required
          placeholder="Contribute technical benchmarks, firsthand production notes, or a sharp counterpoint..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="w-full px-3 py-2.5 rounded-md bg-canvas border border-line text-sm text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
        />

        {error && <p className="text-xs text-delta-down font-medium">{error}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={posting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-flame text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{posting ? "Publishing..." : "Post Reply"}</span>
          </button>
        </div>
      </form>

      {/* Collapsible Nested Thread List */}
      {visibleComments.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface p-8 text-center text-xs text-muted">
          No comments match this stance filter yet. Post the first reply above.
        </div>
      ) : (
        <div className="space-y-3">
          {visibleComments.map((comment) => (
            <CommentBranch
              key={comment.id}
              node={comment}
              replyTargetId={replyTargetId}
              onToggleReply={setReplyTargetId}
              onUpvote={handleUpvoteComment}
              onSubmitInlineReply={handleInlineReply}
              upvotedIds={upvotedIds}
            />
          ))}
        </div>
      )}
    </section>
  );
}
