import Link from "next/link";
import { openStockAssetUrl } from "@/lib/openstock";
import { SITE_CONFIG } from "@/lib/constants";
import { Activity, ArrowUpRight } from "lucide-react";
import type { MarketSnapshot } from "@/types";
import { formatPrice } from "@/lib/utils";
import { AssetMark } from "../feed/Marks";
import { MiniSparkline } from "./Sparkline";

export function MarketPulse({ markets }: { markets: MarketSnapshot[] }) {
  if (!markets.length) return null;
  return (
    <section className="panel flex min-h-[336px] flex-col px-5 pb-3 pt-5 xl:px-6">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="section-title">
          <Activity className="text-flame" size={19} />
          Market pulse
        </h2>
        <Link href="/markets" className="section-link">
          View all
        </Link>
      </div>
      <div className="grid flex-1 content-stretch divide-y divide-line/70">
        {markets.slice(0, 6).map((m) => (
          <a
            href={openStockAssetUrl(m)}
            title={"Open " + m.name + " in OpenStock"}
            key={m.symbol}
            className="grid grid-cols-[4.75rem_minmax(0,1fr)_4.5rem_3.5rem] items-center gap-x-1.5 text-[13px] tabular-nums hover:text-flame"
          >
            <span className="flex items-center gap-2.5 font-semibold">
              <AssetMark symbol={m.symbol} />
              {m.symbol}
            </span>
            <MiniSparkline small symbol={m.symbol} data={m.sparkline} positive={m.changePct >= 0} />
            <span className="col-start-3 text-end font-medium">{formatPrice(m.price)}</span>
            <span
              className={
                m.changePct >= 0
                  ? "text-end font-medium text-delta-up"
                  : "text-end font-medium text-delta-down"
              }
            >
              {m.changePct > 0 ? "+" : ""}
              {m.changePct.toFixed(2)}%
            </span>
            <span className="sr-only">Open in OpenStock</span>
          </a>
        ))}
      </div>
      <a
        href={SITE_CONFIG.openStockUrl}
        className="section-link mt-2 flex items-center justify-center gap-1 border-t border-line pt-3 pb-1"
      >
        Explore markets on OpenStock <ArrowUpRight size={15} />
      </a>
    </section>
  );
}
