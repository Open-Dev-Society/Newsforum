"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Flame, Search, X } from "lucide-react";

interface SearchItem {
  id: number;
  slug: string;
  title: string;
  category: string;
  sourceName: string;
  upvotes: number;
  readMinutes: number;
}

export function CommandPalette({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<SearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(t);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
        if (!res.ok) return;
        const data = await res.json();
        if (active) setItems(data.items || []);
      } finally {
        if (active) setLoading(false);
      }
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, query]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const go = (slug: string) => {
    onClose();
    setQuery("");
    router.push(`/story/${slug}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Search Dear Localhost Threads"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-lg border border-line-strong bg-surface shadow-sheet overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-line bg-surface-2">
          <Search className="w-4 h-4 text-flame shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search headlines, repos, authors, or topics..."
            className="flex-1 bg-transparent text-sm text-ink placeholder:text-subtle focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 text-muted hover:text-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-line">
          {loading && items.length === 0 ? (
            <div className="p-6 text-center font-mono text-xs text-subtle">
              Searching threads...
            </div>
          ) : items.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted">
              No matching threads found.
            </div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item.slug)}
                className="w-full px-4 py-3 text-left hover:bg-canvas transition-colors flex items-center justify-between gap-3 group"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 font-mono text-[10px] text-subtle">
                    <span className="font-semibold text-flame">{item.category}</span>
                    <span>·</span>
                    <span>{item.sourceName}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5">
                      <Flame className="w-3 h-3" />
                      {item.upvotes}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-ink group-hover:text-flame truncate">
                    {item.title}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-subtle group-hover:text-flame shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
