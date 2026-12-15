"use client";

import React, { useState } from "react";
import type { PollRecord } from "@/types";
import { cn } from "@/lib/utils";
import { BarChart3, Check } from "lucide-react";

export function PollCard({
  initialPoll,
}: {
  initialPoll: PollRecord;
  variant?: "surface" | "plum";
}) {
  const [poll, setPoll] = useState<PollRecord>(initialPoll);
  const [voting, setVoting] = useState(false);

  const castVote = async (optionIndex: number) => {
    if (voting) return;
    setVoting(true);
    try {
      const res = await fetch("/api/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pollId: poll.id, optionIndex }),
      });
      if (res.status === 401) {
        window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setPoll((prev) => ({
          ...prev,
          options: data.poll.options,
          totalVotes: data.poll.totalVotes,
          myVoteIndex: data.poll.myVoteIndex,
        }));
      }
    } finally {
      setVoting(false);
    }
  };

  const hasVoted = poll.myVoteIndex !== null;

  return (
    <div className="rounded-lg border border-line bg-surface p-4 shadow-wire space-y-3.5">
      <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
        <div className="flex items-center gap-1.5">
          <BarChart3 className="w-3.5 h-3.5 text-flame" />
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-ink">
            Community Poll
          </span>
        </div>
        <span className="font-mono text-[10px] text-subtle px-1.5 py-0.5 rounded bg-surface-2">
          {poll.category}
        </span>
      </div>

      <h3 className="text-sm font-semibold text-ink leading-snug">{poll.question}</h3>

      <div className="space-y-2">
        {poll.options.map((opt, idx) => {
          const pct =
            poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 100) : 0;
          const isMine = poll.myVoteIndex === idx;

          return (
            <button
              key={opt.label}
              type="button"
              onClick={() => castVote(idx)}
              disabled={voting}
              className={cn(
                "w-full relative overflow-hidden rounded-md border text-left px-3 py-2 text-xs transition-colors",
                isMine
                  ? "border-flame bg-flame-soft"
                  : "border-line bg-canvas hover:border-line-strong"
              )}
            >
              {hasVoted && (
                <div
                  className={cn(
                    "absolute inset-y-0 left-0 transition-all duration-300",
                    isMine ? "bg-flame/15" : "bg-surface-2"
                  )}
                  style={{ width: `${pct}%` }}
                />
              )}
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-medium text-ink">
                  {isMine && <Check className="w-3.5 h-3.5 text-flame shrink-0" />}
                  <span>{opt.label}</span>
                </span>
                {hasVoted && (
                  <span className="font-mono text-[11px] font-semibold text-ink tabular-nums">
                    {pct}%
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between font-mono text-[10px] text-subtle pt-1">
        <span>{poll.totalVotes.toLocaleString()} votes recorded</span>
        <span>{hasVoted ? "Vote saved" : "Click an option to vote"}</span>
      </div>
    </div>
  );
}
