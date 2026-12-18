"use client";
import { SITE_CONFIG } from "@/lib/constants";
import { Dialog } from "@/components/layout/Dialog";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Flame, Search, X } from "lucide-react";

interface SearchItem {
  id: number | string;
  isPost?: boolean;
  isIssue?: boolean;
  slug: string;
  title: string;
  category: string;
  sourceName: string;
  upvotes?: number;
}

export function CommandPalette({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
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
      } catch {
        if (active) setItems([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, query]);

  if (!isOpen) return null;

  const go = (item: SearchItem) => {
    onClose();
    setQuery("");
    router.push((item.isIssue ? "/newsletter/" : item.isPost ? "/blog/" : "/story/") + item.slug);
  };

  return (
    <Dialog label={`Search ${SITE_CONFIG.name}`} onClose={onClose} top>
      <div className="w-full max-w-2xl rounded-2xl border border-line bg-surface shadow-sheet overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-line bg-surface">
          <Search className="w-4 h-4 text-flame shrink-0" />
          <input
            ref={inputRef}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !loading && items[0]) go(items[0]);
            }}
            type="search"
            aria-label="Search headlines, sources, or topics"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${SITE_CONFIG.name}…`}
            className="flex-1 bg-transparent text-sm text-ink placeholder:text-subtle focus:outline-none focus:shadow-none"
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
            <div className="p-6 text-center text-xs text-subtle">Searching…</div>
          ) : items.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted">No matching posts or stories.</div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item)}
                className="w-full px-4 py-3 text-left hover:bg-canvas transition-colors flex items-center justify-between gap-3 group"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-[11px] text-subtle">
                    <span className="font-semibold text-flame">{item.category}</span>
                    <span>·</span>
                    <span>{item.sourceName}</span>
                    {!item.isIssue && !item.isPost && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-0.5">
                          <Flame className="w-3 h-3" />
                          {item.upvotes}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-ink group-hover:text-flame line-clamp-2">
                    {item.title}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-subtle group-hover:text-flame shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </Dialog>
  );
}
