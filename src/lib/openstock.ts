import { SITE_CONFIG } from "./constants";
import type { MarketSnapshot } from "@/types";

// OpenStock's public /s directory covers US equities. Crypto has no public ticker page.
export function openStockAssetUrl({ kind, symbol }: Pick<MarketSnapshot, "kind" | "symbol">) {
  return kind === "tech" && ["AAPL", "MSFT", "NVDA"].includes(symbol)
    ? SITE_CONFIG.openStockUrl + "s/" + symbol
    : SITE_CONFIG.openStockUrl;
}
