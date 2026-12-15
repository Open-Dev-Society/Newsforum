import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import * as sqliteSchema from "@/db/schema";
import { getMarketSnapshots as getSqliteMarketSnapshots } from "@/db/queries";
import { getPgDb } from "@/db/pg";
import * as pgSchema from "@/db/pg/schema";
import type { MarketSnapshot } from "@/types";
import { isPostgresActive } from "./helpers";

export async function listMarketSnapshots(): Promise<MarketSnapshot[]> {
  if (!isPostgresActive()) {
    return getSqliteMarketSnapshots();
  }

  const { db } = getPgDb();
  const rows = await db
    .select()
    .from(pgSchema.marketSnapshots)
    .orderBy(asc(pgSchema.marketSnapshots.id));

  return rows.map((r) => ({
    id: r.id,
    symbol: r.symbol,
    name: r.name,
    price: r.price,
    changePct: r.changePct,
    kind: r.kind as "crypto" | "tech" | "index",
    sparkline: Array.isArray(r.sparklineJson) ? r.sparklineJson : [],
    isLive: Boolean(r.isLive),
    updatedAt:
      r.updatedAt instanceof Date
        ? r.updatedAt.toISOString()
        : String(r.updatedAt),
  }));
}

export async function getMarketMetaBySymbol(symbol: string): Promise<{
  id: number;
  sparkline: number[];
  isLive: boolean;
} | null> {
  if (!isPostgresActive()) {
    const { db } = getDb();
    const row = db
      .select()
      .from(sqliteSchema.marketSnapshots)
      .where(eq(sqliteSchema.marketSnapshots.symbol, symbol))
      .get();
    if (!row) return null;
    let sparkline: number[] = [];
    try {
      sparkline = JSON.parse(row.sparklineJson);
    } catch {
      sparkline = [];
    }
    return { id: row.id, sparkline, isLive: Boolean(row.isLive) };
  }

  const { db } = getPgDb();
  const rows = await db
    .select()
    .from(pgSchema.marketSnapshots)
    .where(eq(pgSchema.marketSnapshots.symbol, symbol))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    sparkline: Array.isArray(row.sparklineJson) ? row.sparklineJson : [],
    isLive: Boolean(row.isLive),
  };
}

export async function updateMarketQuoteById(params: {
  id: number;
  price: number;
  changePct: number;
  sparkline: number[];
  updatedAt: string;
}): Promise<void> {
  if (!isPostgresActive()) {
    const { db } = getDb();
    db.update(sqliteSchema.marketSnapshots)
      .set({
        price: params.price,
        changePct: params.changePct,
        sparklineJson: JSON.stringify(params.sparkline),
        isLive: true,
        updatedAt: params.updatedAt,
      })
      .where(eq(sqliteSchema.marketSnapshots.id, params.id))
      .run();
    return;
  }

  const { db } = getPgDb();
  await db
    .update(pgSchema.marketSnapshots)
    .set({
      price: params.price,
      changePct: params.changePct,
      sparklineJson: params.sparkline,
      isLive: true,
      updatedAt: new Date(params.updatedAt),
    })
    .where(eq(pgSchema.marketSnapshots.id, params.id));
}
