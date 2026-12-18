import { ArrowUpRight } from "lucide-react";
import { SITE_CONFIG } from "@/lib/constants";
import type { Metadata } from "next";
import { getMarketSnapshots, getStories } from "@/db/queries";
import { getReaderIdFromCookies } from "@/lib/reader";
import { MarketsClient } from "@/components/markets/MarketsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Markets",
  description: "Live CoinGecko crypto and Yahoo Finance equity quotes paired with capital threads.",
};

export default async function MarketsPage() {
  const readerId = await getReaderIdFromCookies();
  const markets = await getMarketSnapshots();
  const stories = (await getStories({ sort: "trending", limit: 24, readerId })).filter(
    (s) => s.category === "Markets" || s.category === "Tech" || s.category === "AI",
  );

  return (
    <div className="shell space-y-7 pt-7 sm:pt-10">
      <header className="space-y-1.5">
        <h1 className="page-title">Markets</h1>
        <p className="text-sm text-muted sm:text-[15px]">
          Crypto and tech stocks from CoinGecko and Yahoo Finance.{" "}
          <a href={SITE_CONFIG.openStockUrl} className="font-medium text-flame hover:underline">
            Explore markets on OpenStock&nbsp;<ArrowUpRight aria-hidden="true" size={16} className="inline-block shrink-0 align-[-0.15em]" />
          </a>
        </p>
      </header>

      <MarketsClient initialMarkets={markets} initialStories={stories} />
    </div>
  );
}
