import { NextResponse } from "next/server";
import { fetchAssetReport } from "@/lib/market-intel";
import { internalError } from "@/lib/api-utils";
import type { MarketChartRange } from "@/types";

export const dynamic = "force-dynamic";

const VALID_RANGES = new Set<MarketChartRange>(["1d", "7d", "30d", "90d", "1y"]);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ symbol: string }> }
) {
  try {
    const { searchParams } = new URL(request.url);
    const rawRange = searchParams.get("range") as MarketChartRange | null;
    const range: MarketChartRange =
      rawRange && VALID_RANGES.has(rawRange) ? rawRange : "7d";
    const coingeckoId = searchParams.get("cgId") ?? undefined;

    const symbol = decodeURIComponent((await params).symbol || "").trim().toUpperCase();
    if (!symbol || !/^[A-Z0-9.-]{1,16}$/.test(symbol)) {
      return NextResponse.json({ error: "Invalid asset symbol." }, { status: 400 });
    }

    const report = await fetchAssetReport({ symbol, range, coingeckoId });
    if (!report) {
      return NextResponse.json(
        { error: `No market data found for ${symbol}.` },
        { status: 404 }
      );
    }

    return NextResponse.json({ report });
  } catch (err: unknown) {
    return internalError("GET /api/markets/[symbol]", err, "Failed to load asset report.");
  }
}
