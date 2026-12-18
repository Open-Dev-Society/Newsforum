import { getCloudflareContext } from "@opennextjs/cloudflare";
import { Pool } from "pg";
import { after } from "next/server";
import { Pool as NeonPool } from "@neondatabase/serverless";

export function onNeon() {
  return Boolean(process.env.NEON_DATABASE_URL?.trim());
}

// A socket opened in one Workers request cannot serve the next one.
export function workerContext(): object | undefined {
  if (process.env.DL_RUNTIME === "workers") return getCloudflareContext().ctx;
}
const requestPools = new WeakMap<object, Pool>();
let pool: Pool | undefined;
export function neonPool() {
  if (!onNeon()) throw new Error("NEON_DATABASE_URL is required.");
  const ctx = workerContext();
  const cached = ctx ? requestPools.get(ctx) : pool;
  if (cached) return cached;
  // Use WebSockets on Workers and reuse connections only within this request.
  const Driver = ctx ? NeonPool : Pool;
  const client = new Driver({
    connectionString: process.env.NEON_DATABASE_URL!.trim(),
    max: 4,
    idleTimeoutMillis: ctx ? 1000 : 10000,
    connectionTimeoutMillis: 10000,
  }) as Pool;
  // An idle socket can close independently of an in-flight query. Never log the
  // error object, which may contain the client and its connection parameters.
  client.on("error", () => console.warn("Database pool lost an idle connection."));
  if (ctx) {
    requestPools.set(ctx, client);
    after(async () => {
      requestPools.delete(ctx);
      await client.end();
    });
  } else pool = client;
  return client;
}
export async function closeNeon() {
  await pool?.end();
  pool = undefined;
}
