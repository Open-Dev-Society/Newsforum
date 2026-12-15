import React from "react";
import Link from "next/link";
import { ORGANIZATION_CONFIG, type OrgHandle } from "@/lib/constants";
import { Globe, Mail } from "lucide-react";

function OrgHandleIcon({ id }: { id: OrgHandle["id"] }) {
  switch (id) {
    case "website":
      return <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case "email":
      return <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case "github":
      return (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true">
          <path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49l-.01-1.7c-2.78.62-3.37-1.37-3.37-1.37-.46-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.62.07-.62 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.85.09-.66.35-1.12.64-1.37-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05a9.4 9.4 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.8-4.57 5.05.36.32.68.94.68 1.9l-.01 2.81c0 .27.18.6.69.49A10.22 10.22 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z" />
        </svg>
      );
    case "x":
      return (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case "discord":
      return (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true">
          <path d="M19.27 5.33A16.6 16.6 0 0 0 15.1 4l-.2.4a15.3 15.3 0 0 1 3.7 1.86 12.6 12.6 0 0 0-11.2 0A15.3 15.3 0 0 1 9.1 4.4L8.9 4a16.6 16.6 0 0 0-4.17 1.33C2.1 9.27 1.38 13.1 1.74 16.88a16.8 16.8 0 0 0 5.1 2.6l1.1-1.5a10.9 10.9 0 0 1-1.73-.84l.42-.33a11.9 11.9 0 0 0 10.74 0l.42.33c-.55.33-1.13.61-1.73.84l1.1 1.5a16.8 16.8 0 0 0 5.1-2.6c.43-4.38-.72-8.18-3-11.55ZM8.68 14.6c-1 0-1.82-.93-1.82-2.07s.8-2.07 1.82-2.07 1.84.93 1.82 2.07c0 1.14-.8 2.07-1.82 2.07Zm6.64 0c-1 0-1.82-.93-1.82-2.07s.8-2.07 1.82-2.07 1.84.93 1.82 2.07c0 1.14-.8 2.07-1.82 2.07Z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
        </svg>
      );
  }
}

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface mt-12">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 space-y-4 text-xs text-muted">
        {/* Open Dev Society Organization & Official Handles */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-line/70">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <a
              href={ORGANIZATION_CONFIG.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 font-semibold text-ink hover:text-flame transition-colors"
            >
              <span className="px-1.5 py-0.5 rounded bg-ink text-canvas font-mono text-[10px] font-bold tracking-wider uppercase">
                {ORGANIZATION_CONFIG.shortMark}
              </span>
              <span>Built by {ORGANIZATION_CONFIG.name}</span>
            </a>
            <span className="hidden sm:inline text-line-strong" aria-hidden="true">
              ·
            </span>
            <span className="text-muted">{ORGANIZATION_CONFIG.tagline}</span>
          </div>

          <nav
            aria-label="Open Dev Society official channels"
            className="flex flex-wrap items-center gap-x-4 gap-y-2"
          >
            {ORGANIZATION_CONFIG.handles.map((item) => (
              <a
                key={item.id}
                href={item.href}
                target={item.external ? "_blank" : undefined}
                rel={item.external ? "noopener noreferrer" : undefined}
                aria-label={`${ORGANIZATION_CONFIG.name} on ${item.platform}: ${item.handle}`}
                title={`${item.platform}: ${item.handle}`}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted hover:text-flame transition-colors"
              >
                <OrgHandleIcon id={item.id} />
                <span>{item.handle}</span>
              </a>
            ))}
          </nav>
        </div>

        {/* Kyber Sources & Site Navigation */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 font-mono text-[11px]">
            <span className="font-bold text-ink">KYBER</span>
            <span className="hidden sm:inline">·</span>
            <span>Live Sources: HN · GitHub · Lobsters · HF Papers · Spaceflight · DEV · CoinGecko · Yahoo Finance</span>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <Link href="/" className="hover:text-ink transition-colors">
              Front Page
            </Link>
            <Link href="/forum" className="hover:text-ink transition-colors">
              Debates
            </Link>
            <Link href="/markets" className="hover:text-ink transition-colors">
              Markets
            </Link>
            <Link href="/saved" className="hover:text-ink transition-colors">
              Saved
            </Link>
            <Link
              href="/feed.xml"
              className="font-mono text-[11px] text-flame hover:underline"
            >
              RSS
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
