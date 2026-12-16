"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORIES } from "@/lib/constants";
import { cacheStoriesInBrowser } from "@/lib/story-cache";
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
  const [author, setAuthor] = useState("");
  const [summary, setSummary] = useState("");
  const [whyItMatters, setWhyItMatters] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          sourceUrl: sourceUrl.trim() || "https://news.ycombinator.com",
          author: author.trim() || "Community Member",
          summary,
          whyItMatters,
        }),
      });
      if (res.status === 401) {
        onClose();
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit thread.");

      setTitle("");
      setSourceUrl("");
      setSummary("");
      setWhyItMatters("");
      onClose();
      onCreated?.();
      if (data.story?.slug) {
        cacheStoriesInBrowser([data.story]);
        router.push(`/story/${data.story.slug}`);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to publish thread.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Submit a Thread"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-lg border border-line-strong bg-surface shadow-sheet overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-line bg-surface-2 flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink">Submit Story or Ask Dear Localhost</h2>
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
            <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Headline
            </label>
            <input
              type="text"
              required
              minLength={8}
              placeholder="Clear, factual headline or Show Dear Localhost / Ask Dear Localhost..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-canvas border border-line text-sm text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-subtle">
                Topic
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as StoryCategory)}
                className="w-full px-3 py-2 rounded-md bg-canvas border border-line text-xs text-ink focus:outline-none focus:border-ink"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-subtle">
                Your Handle
              </label>
              <input
                type="text"
                placeholder="e.g. priya_k"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-canvas border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Source URL
            </label>
            <input
              type="url"
              required
              placeholder="https://github.com/..."
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-canvas border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
            />
          </div>

          <div className="space-y-1">
            <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Opening Summary
            </label>
            <textarea
              rows={3}
              required
              minLength={12}
              placeholder="What changed, what does the benchmark/source show, and why start a thread here?"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-canvas border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
            />
          </div>

          <div className="space-y-1">
            <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Context Note (Optional)
            </label>
            <input
              type="text"
              placeholder="Key takeaway or metric from the primary source"
              value={whyItMatters}
              onChange={(e) => setWhyItMatters(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-canvas border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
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
              className="px-3.5 py-1.5 rounded-md border border-line text-xs text-muted hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-flame text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? "Posting..." : "Publish Thread"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
