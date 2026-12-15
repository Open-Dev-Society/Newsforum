import type { Metadata } from "next";
import { listMarketSnapshots } from "@/db/repositories/markets";
import { listStories } from "@/db/repositories/stories";
import { resolveReadActorId } from "@/lib/auth-actor";
import { syncLiveMarketsIfStale } from "@/lib/live-sync";
import { MarketsClient } from "@/components/markets/MarketsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Markets",
  description: "Live CoinGecko crypto and Yahoo Finance equity quotes paired with capital threads.",
};

export default async function MarketsPage() {
  await syncLiveMarketsIfStale(120_000);
  const readerId = await resolveReadActorId();
  const [markets, allStories] = await Promise.all([
    listMarketSnapshots(),
    listStories({ sort: "trending", limit: 24, readerId }),
  ]);
  const stories = allStories.filter(
    (s) => s.category === "Markets" || s.category === "Tech" || s.category === "AI"
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <header className="border-b border-line pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-flame">
            Kyber · Market Ledger
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink">
            Markets &amp; Capital Threads
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-muted max-w-md">
          Live CoinGecko cryptocurrency pricing paired with live NVDA, AAPL &amp; MSFT equity quotes.
        </p>
      </header>

      <MarketsClient initialMarkets={markets} initialStories={stories} />
    </div>
  );
}
