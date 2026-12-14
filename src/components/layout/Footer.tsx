import React from "react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface mt-12">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted">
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
    </footer>
  );
}
