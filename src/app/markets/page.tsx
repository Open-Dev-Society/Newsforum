import type { Metadata } from "next";
import { listMarketSnapshots } from "@/db/repositories/markets";
import { listStories } from "@/db/repositories/stories";
import { resolveReadActorId } from "@/lib/auth-actor";
import { syncLiveMarketsIfStale } from "@/lib/live-sync";
import { fetchExpandedMarkets } from "@/lib/market-intel";
import { MarketsClient } from "@/components/markets/MarketsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Markets",
  description:
    "All live CoinGecko crypto markets and tech equities with interactive historical charts and market reports.",
};

export default async function MarketsPage() {
  await syncLiveMarketsIfStale(120_000);
  const readerId = await resolveReadActorId();
  const [markets, expanded, allStories] = await Promise.all([
    listMarketSnapshots(),
    fetchExpandedMarkets(),
    listStories({ sort: "trending", limit: 36, readerId }),
  ]);

  const stories = allStories.filter(
    (s) => s.category === "Markets" || s.category === "Tech" || s.category === "AI"
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <header className="border-b border-line pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-flame">
            Dear Localhost · Market Terminal
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink">
            Crypto Markets, Equities &amp; Reports
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-muted max-w-md">
          Live top-20 crypto market cap ledger and tech equities. Click any asset to inspect
          multi-timeframe price charts, liquidity stats, and technical reports.
        </p>
      </header>

      <MarketsClient
        initialMarkets={markets}
        initialAssets={expanded.assets}
        initialOverview={expanded.overview}
        initialStories={stories}
      />
    </div>
  );
}
