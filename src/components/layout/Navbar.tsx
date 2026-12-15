"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn, formatPrice } from "@/lib/utils";
import { ORGANIZATION_CONFIG, type OrgHandle } from "@/lib/constants";
import type { MarketSnapshot } from "@/types";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { PostModal } from "@/components/layout/PostModal";
import {
  ArrowRight,
  Globe,
  LogOut,
  Mail,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sun,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Front Page" },
  { href: "/forum", label: "Debates" },
  { href: "/markets", label: "Markets" },
  { href: "/saved", label: "Saved" },
];

function OrgHandleIcon({ id }: { id: OrgHandle["id"] }) {
  switch (id) {
    case "website":
      return <Globe className="w-3 h-3 shrink-0" aria-hidden="true" />;
    case "email":
      return <Mail className="w-3 h-3 shrink-0" aria-hidden="true" />;
    case "github":
      return (
        <svg viewBox="0 0 24 24" className="w-3 h-3 shrink-0 fill-current" aria-hidden="true">
          <path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49l-.01-1.7c-2.78.62-3.37-1.37-3.37-1.37-.46-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.62.07-.62 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.85.09-.66.35-1.12.64-1.37-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05a9.4 9.4 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.8-4.57 5.05.36.32.68.94.68 1.9l-.01 2.81c0 .27.18.6.69.49A10.22 10.22 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z" />
        </svg>
      );
    case "x":
      return (
        <svg viewBox="0 0 24 24" className="w-3 h-3 shrink-0 fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case "discord":
      return (
        <svg viewBox="0 0 24 24" className="w-3 h-3 shrink-0 fill-current" aria-hidden="true">
          <path d="M19.27 5.33A16.6 16.6 0 0 0 15.1 4l-.2.4a15.3 15.3 0 0 1 3.7 1.86 12.6 12.6 0 0 0-11.2 0A15.3 15.3 0 0 1 9.1 4.4L8.9 4a16.6 16.6 0 0 0-4.17 1.33C2.1 9.27 1.38 13.1 1.74 16.88a16.8 16.8 0 0 0 5.1 2.6l1.1-1.5a10.9 10.9 0 0 1-1.73-.84l.42-.33a11.9 11.9 0 0 0 10.74 0l.42.33c-.55.33-1.13.61-1.73.84l1.1 1.5a16.8 16.8 0 0 0 5.1-2.6c.43-4.38-.72-8.18-3-11.55ZM8.68 14.6c-1 0-1.82-.93-1.82-2.07s.8-2.07 1.82-2.07 1.84.93 1.82 2.07c0 1.14-.8 2.07-1.82 2.07Zm6.64 0c-1 0-1.82-.93-1.82-2.07s.8-2.07 1.82-2.07 1.84.93 1.82 2.07c0 1.14-.8 2.07-1.82 2.07Z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" className="w-3 h-3 shrink-0 fill-current" aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
        </svg>
      );
  }
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [dark, setDark] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncNote, setSyncNote] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [ticker, setTicker] = useState<MarketSnapshot[]>([]);
  const [sessionUser, setSessionUser] = useState<{
    id: string;
    username: string;
    displayName?: string | null;
    avatarUrl?: string | null;
    reputationScore?: number;
  } | null>(null);

  const loadMarkets = useCallback(async () => {
    try {
      const res = await fetch("/api/markets", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.markets)) setTicker(data.markets);
      }
    } catch {
      // Ignore background ticker fetch errors.
    }
  }, []);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    loadMarkets();

    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) setSessionUser(data.user);
      })
      .catch(() => undefined);

    const onFeedUpdated = () => {
      loadMarkets();
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    const tickerInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadMarkets();
      }
    }, 60_000);

    window.addEventListener("openforum:feed-updated", onFeedUpdated);
    window.addEventListener("keydown", onKey);
    return () => {
      clearInterval(tickerInterval);
      window.removeEventListener("openforum:feed-updated", onFeedUpdated);
      window.removeEventListener("keydown", onKey);
    };
  }, [loadMarkets]);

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
        if (Array.isArray(data.markets)) setTicker(data.markets);
        setSyncNote(
          data.insertedStories > 0 ? `+${data.insertedStories} new` : "Up to date"
        );
        window.dispatchEvent(new CustomEvent("openforum:feed-updated", { detail: data }));
        router.refresh();
        setTimeout(() => setSyncNote(""), 3500);
      }
    } finally {
      setSyncing(false);
    }
  };

  return (
    <>
      {/* Obsidian Live Market & Edition Strip */}
      <div className="bg-[#0A0A09] dark:bg-[#070706] text-white/90 text-[11px] py-1.5 px-4 border-b border-white/10 dark:border-[#2E2D28]">
        <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar min-w-0">
            <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] font-semibold text-white shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D94E28] animate-pulse" />
              LIVE WIRE
            </span>

            {ticker.length > 0 ? (
              <div className="flex items-center divide-x divide-white/10 font-mono text-[11px] shrink-0">
                {ticker.slice(0, 6).map((m) => {
                  const up = m.changePct >= 0;
                  return (
                    <Link
                      key={m.symbol}
                      href="/markets"
                      className="inline-flex items-center gap-1.5 px-3 first:pl-0 text-white/85 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-white">{m.symbol}</span>
                      <span className="tabular-nums text-white/75">
                        {formatPrice(m.price)}
                      </span>
                      <span
                        className={cn(
                          "tabular-nums text-[10px] font-medium",
                          up ? "text-emerald-400" : "text-red-400"
                        )}
                      >
                        {up ? "+" : ""}
                        {m.changePct.toFixed(2)}%
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <span className="truncate text-white/75">
                Syncing HN, GitHub, Lobsters, HF Papers, Spaceflight, DEV &amp; Markets
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden lg:inline font-mono text-[10px] tracking-[0.14em] uppercase text-white/45">
              {new Intl.DateTimeFormat("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              }).format(new Date())}
            </span>
            <Link
              href="/markets"
              className="inline-flex items-center gap-1 font-mono text-[10px] text-white/85 hover:text-[#D94E28] transition-colors"
            >
              <span>Markets</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* Main Warm Alabaster Editorial Navbar */}
      <header className="sticky top-0 z-40 bg-canvas/[0.97] backdrop-blur-md border-b border-line">
        {/* Organization Colophon & Official Handles Strip */}
        <div className="border-b border-line/70 bg-surface-2/60">
          <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-1.5 flex items-center justify-between gap-3 text-[11px]">
            <div className="flex items-center gap-2 shrink-0 min-w-0">
              <a
                href={ORGANIZATION_CONFIG.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-flame transition-colors"
              >
                <span className="px-1.5 py-0.5 rounded bg-ink text-canvas font-mono text-[9px] font-bold tracking-wider uppercase">
                  {ORGANIZATION_CONFIG.shortMark}
                </span>
                <span>{ORGANIZATION_CONFIG.name}</span>
              </a>
              <span className="hidden xl:inline text-line-strong" aria-hidden="true">
                ·
              </span>
              <span className="hidden xl:inline text-muted truncate">
                {ORGANIZATION_CONFIG.tagline}
              </span>
            </div>

            <nav
              aria-label="Open Dev Society official channels"
              className="flex items-center gap-3 sm:gap-3.5 overflow-x-auto no-scrollbar min-w-0"
            >
              {ORGANIZATION_CONFIG.handles.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  target={item.external ? "_blank" : undefined}
                  rel={item.external ? "noopener noreferrer" : undefined}
                  aria-label={`${ORGANIZATION_CONFIG.name} on ${item.platform}: ${item.handle}`}
                  title={`${item.platform}: ${item.handle}`}
                  className="inline-flex items-center gap-1 font-mono text-[10px] sm:text-[11px] text-muted hover:text-flame transition-colors whitespace-nowrap shrink-0"
                >
                  <OrgHandleIcon id={item.id} />
                  <span>{item.handle}</span>
                </a>
              ))}
            </nav>
          </div>
        </div>

        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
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
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search threads"
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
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
              title="Sync live feeds and market quotes"
              aria-label="Sync live feeds"
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-medium text-muted hover:text-ink transition-colors disabled:opacity-60"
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
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-line bg-surface text-muted hover:text-ink flex items-center justify-center transition-colors"
            >
              {dark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            {sessionUser ? (
              <button
                type="button"
                onClick={handleSignOut}
                title={`Signed in as @${sessionUser.username} · Click to sign out`}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border border-line bg-surface text-[11px] sm:text-xs font-mono text-ink hover:border-line-strong transition-colors"
              >
                {sessionUser.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={sessionUser.avatarUrl}
                    alt={sessionUser.username}
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-flame text-white text-[9px] font-bold flex items-center justify-center shrink-0 uppercase">
                    {sessionUser.username.slice(0, 1)}
                  </span>
                )}
                <span className="max-w-[72px] sm:max-w-[110px] truncate">
                  @{sessionUser.username}
                </span>
                <LogOut className="w-3 h-3 text-muted shrink-0" />
              </button>
            ) : (
              <div className="flex items-center gap-1">
                <Link
                  href="/login"
                  className="inline-flex items-center px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-medium text-muted hover:text-ink transition-colors whitespace-nowrap"
                >
                  Sign in
                </Link>
                <Link
                  href="/login?mode=signup"
                  className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full border border-line bg-surface text-xs font-semibold text-ink hover:border-line-strong transition-colors whitespace-nowrap"
                >
                  Sign up
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setPostOpen(true)}
              aria-label="Submit thread"
              className="inline-flex items-center gap-1 px-2.5 sm:px-4 py-1.5 rounded-full bg-ink text-canvas text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="sm:hidden">Post</span>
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
