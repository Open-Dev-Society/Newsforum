import { NextResponse } from "next/server";
import { getMarketSnapshots } from "@/db/queries";
import { internalError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const markets = await getMarketSnapshots();
    return NextResponse.json({ markets });
  } catch (err: unknown) {
    return internalError("GET /api/markets", err, "Failed to load market quotes.");
  }
}
