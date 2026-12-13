"use client";

import React, { useState } from "react";
import { CATEGORIES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { StoryCategory, WatchlistConfig } from "@/types";
import { Plus, SlidersHorizontal, X } from "lucide-react";

interface RadarModalProps {
  isOpen: boolean;
  onClose: () => void;
  watchlist: WatchlistConfig;
  onSave: (next: WatchlistConfig) => void;
}

export function RadarModal({ isOpen, onClose, watchlist, onSave }: RadarModalProps) {
  const [topics, setTopics] = useState<StoryCategory[]>(watchlist.topics);
  const [keywords, setKeywords] = useState<string[]>(watchlist.keywords);
  const [kwInput, setKwInput] = useState("");
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const toggleTopic = (t: StoryCategory) => {
    setTopics((prev) =>
      prev.includes(t) ? prev.filter((item) => item !== t) : [...prev, t]
    );
  };

  const addKeyword = () => {
    const clean = kwInput.trim();
    if (clean.length < 2 || keywords.includes(clean)) return;
    setKeywords((prev) => [...prev, clean].slice(0, 12));
    setKwInput("");
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topics, keywords }),
      });
      if (res.ok) {
        const data = await res.json();
        onSave(data.watchlist ?? { topics, keywords, updatedAt: new Date().toISOString() });
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Customize My Topics"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-lg border border-line bg-surface shadow-sheet p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-flame" />
            <h2 className="text-base font-bold text-ink">Customize My Topics</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 text-muted hover:text-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-subtle">
            Tracked Topics
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const active = topics.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleTopic(cat)}
                  className={cn(
                    "px-3 py-1.5 rounded-md border text-xs font-medium transition-colors",
                    active
                      ? "bg-ink text-canvas border-ink"
                      : "bg-canvas border-line text-muted hover:text-ink"
                  )}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-subtle">
            Tracked Keywords ({keywords.length}/12)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {keywords.map((kw) => (
              <span
                key={kw}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-2 border border-line text-xs text-ink"
              >
                {kw}
                <button
                  type="button"
                  onClick={() => setKeywords((prev) => prev.filter((k) => k !== kw))}
                  aria-label={`Remove ${kw}`}
                  className="text-subtle hover:text-flame"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={kwInput}
              onChange={(e) => setKwInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addKeyword();
                }
              }}
              placeholder="Add keyword (e.g. WebGPU, Rust, SQLite)"
              className="flex-1 px-3 py-1.5 rounded-md bg-canvas border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
            />
            <button
              type="button"
              onClick={addKeyword}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-line bg-surface-2 text-xs font-medium text-ink"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-md border border-line text-xs text-muted hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-1.5 rounded-md bg-flame text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Topics"}
          </button>
        </div>
      </div>
    </div>
  );
}
