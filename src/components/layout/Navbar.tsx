"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { PostModal } from "@/components/layout/PostModal";
import { ArrowRight, LogOut, Moon, Plus, RefreshCw, Search, Sun } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Front Page" },
  { href: "/forum", label: "Debates" },
  { href: "/markets", label: "Markets" },
  { href: "/saved", label: "Saved" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [dark, setDark] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncNote, setSyncNote] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [sessionUser, setSessionUser] = useState<{
    id: string;
    username: string;
  } | null>(null);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) setSessionUser(data.user);
      })
      .catch(() => undefined);

    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleSignOut = async () => {
    await fetch("/api/auth/signout", { method: "POST" });
    setSessionUser(null);
    router.refresh();
  };

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("newsforum-theme", next ? "dark" : "light");
    } catch {
      // Ignore storage access restriction.
    }
  };

  const runLiveSync = async () => {
    setSyncing(true);
    setSyncNote("");
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setSyncNote(
          data.insertedStories > 0 ? `+${data.insertedStories} new` : "Synced"
        );
        window.dispatchEvent(new CustomEvent("openforum:feed-updated"));
        router.refresh();
        setTimeout(() => setSyncNote(""), 3500);
      }
    } finally {
      setSyncing(false);
    }
  };

  return (
    <>
      {/* Obsidian Top Announcement Strip */}
      <div className="bg-[#111110] text-white/90 text-[11px] py-1.5 px-4 border-b border-white/10">
        <div className="max-w-[1220px] mx-auto flex items-center justify-center gap-2 text-center truncate">
          <span className="px-1.5 py-0.5 rounded bg-white/15 font-mono text-[10px] font-semibold text-white shrink-0">
            Live
          </span>
          <span className="truncate text-white/80">
            Kyber syncs Hacker News, GitHub Trending, DEV &amp; CoinGecko continuously
          </span>
          <Link
            href="/markets"
            className="inline-flex items-center gap-1 font-medium text-white hover:text-[#D94E28] transition-colors shrink-0"
          >
            <span className="hidden sm:inline">View market tape</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* Main Warm Alabaster Editorial Navbar */}
      <header className="sticky top-0 z-40 bg-canvas/95 backdrop-blur-md border-b border-line">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          {/* Left: Kyber Crystal Emblem + Plain Airy Links */}
          <div className="flex items-center gap-7 min-w-0">
            <Link href="/" className="flex items-center gap-2 shrink-0 group">
              <span className="w-6 h-6 rounded-md bg-ink flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
                  <polygon
                    points="12,2.5 17.5,8 16,18.5 12,21.8 8,18.5 6.5,8"
                    className="fill-canvas"
                  />
                  <polygon points="12,6.2 14.8,10.2 12,18.5 9.2,10.2" fill="#D94E28" />
                </svg>
              </span>
              <span className="font-display font-bold text-base tracking-tight text-ink">
                Kyber
              </span>
            </Link>

            <nav aria-label="Primary" className="hidden md:flex items-center gap-5">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "relative py-1 text-xs font-medium transition-colors",
                      active
                        ? "text-ink font-semibold"
                        : "text-muted hover:text-ink"
                    )}
                  >
                    {item.label}
                    {active && (
                      <span className="absolute left-0 right-0 -bottom-[15px] h-[2px] bg-flame" />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: Text Utilities + Solid Black Pill CTA */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search threads"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden lg:inline font-mono text-[10px] px-1 py-0.5 rounded bg-surface border border-line text-subtle">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={runLiveSync}
              disabled={syncing}
              title="Sync live HN, GitHub Trending, DEV, and CoinGecko quotes"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-muted hover:text-ink transition-colors disabled:opacity-60"
            >
              <RefreshCw
                className={cn("w-3.5 h-3.5 text-flame", syncing && "animate-spin")}
              />
              <span className="hidden sm:inline">
                {syncing ? "Syncing" : syncNote || "Sync"}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              className="w-8 h-8 rounded-full border border-line bg-surface text-muted hover:text-ink flex items-center justify-center transition-colors"
            >
              {dark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            {sessionUser ? (
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono text-muted hover:text-ink transition-colors"
              >
                <span>@{sessionUser.username}</span>
                <LogOut className="w-3 h-3" />
              </button>
            ) : (
              <Link
                href="/login"
                className="hidden sm:inline-flex items-center px-2.5 py-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
              >
                Sign in
              </Link>
            )}

            <button
              type="button"
              onClick={() => setPostOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-full bg-ink text-canvas text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Submit thread</span>
            </button>
          </div>
        </div>

        {/* Mobile Sub-Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-line px-3 py-1.5 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors",
                  active
                    ? "bg-ink text-canvas font-semibold"
                    : "text-muted hover:text-ink"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <CommandPalette isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <PostModal
        isOpen={postOpen}
        onClose={() => setPostOpen(false)}
        onCreated={() => {
          window.dispatchEvent(new CustomEvent("openforum:feed-updated"));
          router.refresh();
        }}
      />
    </>
  );
}
