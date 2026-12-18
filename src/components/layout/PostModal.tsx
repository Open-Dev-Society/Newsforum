"use client";
import { memberFetch, useMember } from "../auth/MemberProvider";
import { Dialog } from "@/components/layout/Dialog";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORIES } from "@/lib/constants";
import type { StoryCategory } from "@/types";
import { AlertCircle, Send, X } from "lucide-react";

export function PostModal({
  isOpen,
  onClose,
  onCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<StoryCategory>("AI");
  const [sourceUrl, setSourceUrl] = useState("");
  const { username } = useMember();
  const [summary, setSummary] = useState("");
  const [whyItMatters, setWhyItMatters] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen || !username) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await memberFetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          sourceUrl: sourceUrl.trim(),
          sourceName: "Community",

          summary,
          whyItMatters,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit thread.");

      setTitle("");
      setSourceUrl("");
      setSummary("");
      setWhyItMatters("");
      onClose();
      onCreated?.();
      if (data.story?.slug) {
        router.push(`/story/${data.story.slug}`);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to publish thread.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog label="New post" onClose={onClose}>
      <div className="w-full max-w-xl rounded-2xl border border-line bg-surface shadow-sheet overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line bg-surface-2 flex items-center justify-between">
          <h2 className="section-title">New post</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 text-muted hover:text-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="post-title" className="text-[13px] font-semibold text-muted">
              Title or question
            </label>
            <input
              type="text"
              required
              minLength={8}
              placeholder="Give your post a clear title"
              id="post-title"
              data-initial-focus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-canvas border border-line text-sm text-ink placeholder:text-subtle focus:outline-none focus:border-flame"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="post-category" className="text-[13px] font-semibold text-muted">
                Topic
              </label>
              <select
                id="post-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as StoryCategory)}
                className="w-full px-3 py-2 rounded-lg bg-canvas border border-line text-sm text-ink focus:outline-none focus:border-flame"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <p className="text-[13px] font-semibold text-muted">Posting as</p>
              <p className="py-2 text-sm font-medium text-ink">@{username}</p>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="post-sourceUrl" className="text-[13px] font-semibold text-muted">
              Link (optional)
            </label>
            <input
              type="url"
              placeholder="https://github.com/..."
              id="post-sourceUrl"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-canvas border border-line text-sm text-ink placeholder:text-subtle focus:outline-none focus:border-flame"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="post-summary" className="text-[13px] font-semibold text-muted">
              Details
            </label>
            <textarea
              rows={3}
              required
              minLength={12}
              placeholder="Share context or describe what you’ve tried."
              id="post-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-canvas border border-line text-sm text-ink placeholder:text-subtle focus:outline-none focus:border-flame"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="post-whyItMatters" className="text-[13px] font-semibold text-muted">
              Why it matters (optional)
            </label>
            <input
              type="text"
              placeholder="What would a good answer help you do?"
              id="post-whyItMatters"
              value={whyItMatters}
              onChange={(e) => setWhyItMatters(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-canvas border border-line text-sm text-ink placeholder:text-subtle focus:outline-none focus:border-flame"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 text-xs text-delta-down">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-line text-xs text-muted hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-flame text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? "Posting..." : "Publish post"}</span>
            </button>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
