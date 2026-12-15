import React from "react";
import Link from "next/link";
import { ORGANIZATION_CONFIG, SITE_CONFIG, type OrgHandle } from "@/lib/constants";
import { ArrowRight, ArrowUpRight, Globe, Mail } from "lucide-react";

const KYBER_FOOTER_LINKS = [
  { label: "Front Page", note: "live feed", href: "/" },
  { label: "Debates", note: "threads & polls", href: "/forum" },
  { label: "Markets", note: "crypto & equities", href: "/markets" },
  { label: "Saved", note: "bookmarks & topics", href: "/saved" },
  { label: "RSS Feed", note: "feed.xml", href: "/feed.xml" },
];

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
    <footer className="border-t border-line bg-surface mt-14 overflow-hidden">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-8">
        {/* Top Split Hero CTA: Kyber Identity + ODS Lineage */}
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.1em] text-subtle">
              <span className="inline-flex items-center gap-1.5 text-ink font-semibold">
                <span className="w-5 h-5 rounded bg-ink flex items-center justify-center">
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" aria-hidden="true">
                    <polygon
                      points="12,2.5 17.5,8 16,18.5 12,21.8 8,18.5 6.5,8"
                      className="fill-canvas"
                    />
                    <polygon points="12,6.2 14.8,10.2 12,18.5 9.2,10.2" fill="#D94E28" />
                  </svg>
                </span>
                <span>{SITE_CONFIG.name}</span>
              </span>
              <span className="text-line-strong" aria-hidden="true">
                ·
              </span>
              <a
                href={ORGANIZATION_CONFIG.website}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-flame transition-colors"
              >
                An {ORGANIZATION_CONFIG.name} project
              </a>
            </div>

            <h2 className="font-display font-bold text-4xl sm:text-5xl lg:text-[56px] tracking-[-0.03em] leading-[0.95] text-ink">
              {SITE_CONFIG.footerHeadline}
            </h2>
            <p className="max-w-[50ch] text-sm sm:text-[15px] leading-relaxed text-muted">
              {SITE_CONFIG.footerDescription}
            </p>
          </div>

          <div className="lg:col-span-5 flex flex-wrap lg:flex-col lg:items-end gap-2.5">
            <a
              href={SITE_CONFIG.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ods-cta-primary inline-flex items-center justify-center gap-2 rounded-md bg-flame text-white font-mono text-xs sm:text-[13px] font-medium px-5 py-3.5 transition-transform active:translate-y-px"
            >
              <span>Contribute to Kyber</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
            <a
              href={ORGANIZATION_CONFIG.discordUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-md border border-line-strong bg-canvas text-ink hover:bg-ink hover:text-canvas font-mono text-xs sm:text-[13px] font-medium px-5 py-3.5 transition-colors active:translate-y-px"
            >
              <OrgHandleIcon id="discord" />
              <span>Join the Discord</span>
            </a>
          </div>
        </div>

        {/* Middle 3-Column Editorial Directory: Kyber | Open Dev Society | Find Us */}
        <div className="mt-12 sm:mt-16 grid gap-10 md:grid-cols-12 md:gap-8">
          {/* Column 1: Kyber Sections */}
          <nav aria-label="Kyber sections" className="md:col-span-4">
            <span className="block font-mono text-[11px] tracking-[0.1em] uppercase text-subtle mb-3">
              {SITE_CONFIG.name}
            </span>
            <ul>
              {KYBER_FOOTER_LINKS.map((link) => (
                <li
                  key={link.href}
                  className="border-t border-line py-2.5 last:border-b"
                >
                  <Link
                    href={link.href}
                    className="group flex items-baseline justify-between gap-3 text-muted hover:text-ink transition-colors"
                  >
                    <span className="text-[14px] font-medium text-ink group-hover:text-flame transition-colors">
                      {link.label}
                    </span>
                    <span className="font-mono text-[11px] text-subtle group-hover:text-muted transition-colors">
                      {link.note}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Column 2: Open Dev Society (Parent Organization) */}
          <nav aria-label="Open Dev Society pages" className="md:col-span-4">
            <span className="block font-mono text-[11px] tracking-[0.1em] uppercase text-subtle mb-3">
              {ORGANIZATION_CONFIG.name}
            </span>
            <ul>
              {ORGANIZATION_CONFIG.pages.map((page) => (
                <li
                  key={page.label}
                  className="border-t border-line py-2.5 last:border-b"
                >
                  <a
                    href={page.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-baseline justify-between gap-3 text-muted hover:text-ink transition-colors"
                  >
                    <span className="text-[14px] font-medium text-ink group-hover:text-flame transition-colors">
                      {page.label}
                    </span>
                    <span className="font-mono text-[11px] text-subtle group-hover:text-muted transition-colors">
                      {page.note}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Column 3: Find Us (Official Handles & Governance) */}
          <div className="md:col-span-4 flex flex-col justify-between">
            <nav aria-label="Open Dev Society official channels">
              <span className="block font-mono text-[11px] tracking-[0.1em] uppercase text-subtle mb-3">
                Find Us
              </span>
              <ul>
                {ORGANIZATION_CONFIG.handles.map((item) => (
                  <li
                    key={item.id}
                    className="border-t border-line py-2.5 last:border-b"
                  >
                    <a
                      href={item.href}
                      target={item.external ? "_blank" : undefined}
                      rel={item.external ? "noopener noreferrer" : undefined}
                      aria-label={`${ORGANIZATION_CONFIG.name} on ${item.platform}: ${item.handle}`}
                      className="group grid grid-cols-[92px_minmax(0,1fr)] items-center gap-3 text-muted hover:text-ink transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 text-[13px] text-muted group-hover:text-ink transition-colors">
                        <OrgHandleIcon id={item.id} />
                        <span>{item.platform}</span>
                      </span>
                      <span className="font-mono text-[12px] text-ink group-hover:text-flame truncate transition-colors">
                        {item.handle}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <a
              href={ORGANIZATION_CONFIG.codeOfConductUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-1.5 font-mono text-[12px] text-muted hover:text-flame transition-colors"
            >
              <span>Code of conduct</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Bottom Copyright & Live Sources Bar */}
        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line pt-4 font-mono text-[11px] text-subtle">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              © 2026 {SITE_CONFIG.name} · An {ORGANIZATION_CONFIG.name} project
            </span>
            <span className="hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-muted">
              Live Sources: HN · GitHub · Lobsters · HF Papers · Spaceflight · DEV · CoinGecko · Yahoo Finance
            </span>
          </div>
          <a
            href={SITE_CONFIG.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-muted hover:text-flame transition-colors"
          >
            <span>Kyber is open source</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>

        {/* Signature Halftone Kyber Wordmark + Open Dev Society Attribution */}
        <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div aria-hidden="true" className="ods-wordmark-wrap">
            <span className="ods-wordmark-layer ods-wordmark-bottom">
              {SITE_CONFIG.name}
            </span>
            <span className="ods-wordmark-layer ods-wordmark-mid">
              {SITE_CONFIG.name}
            </span>
            <span className="ods-wordmark-layer ods-wordmark-top">
              {SITE_CONFIG.name}
            </span>
          </div>

          <a
            href={ORGANIZATION_CONFIG.website}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex flex-col sm:items-end gap-1 pb-1 shrink-0"
          >
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-subtle">
              A project under
            </span>
            <span className="inline-flex items-center gap-2 font-display font-bold text-lg sm:text-xl tracking-tight text-ink group-hover:text-flame transition-colors">
              <span className="px-1.5 py-0.5 rounded bg-ink text-canvas font-mono text-[10px] font-bold tracking-wider uppercase">
                {ORGANIZATION_CONFIG.shortMark}
              </span>
              <span>{ORGANIZATION_CONFIG.name}</span>
              <ArrowUpRight className="w-4 h-4 text-subtle group-hover:text-flame transition-colors" aria-hidden="true" />
            </span>
          </a>
        </div>
      </div>
    </footer>
  );
}
