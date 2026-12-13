import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

export type KyberPgDb = PostgresJsDatabase<typeof schema>;

declare global {
  // eslint-disable-next-line no-var
  var __kyberPgClient: ReturnType<typeof postgres> | undefined;
  // eslint-disable-next-line no-var
  var __kyberPgDb: KyberPgDb | undefined;
  // eslint-disable-next-line no-var
  var __kyberPgUrl: string | undefined;
}

export function isPostgresConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getPgDb(): { db: KyberPgDb; sql: ReturnType<typeof postgres> } {
  if (typeof window !== "undefined") {
    throw new Error("getPgDb() is strictly server-side and cannot run in the browser.");
  }

  const connectionUrl = process.env.DATABASE_URL?.trim();
  if (!connectionUrl) {
    throw new Error(
      "DATABASE_URL is not configured. Set it in .env.local to connect to Supabase PostgreSQL."
    );
  }

  if (
    globalThis.__kyberPgDb &&
    globalThis.__kyberPgClient &&
    globalThis.__kyberPgUrl === connectionUrl
  ) {
    return { db: globalThis.__kyberPgDb, sql: globalThis.__kyberPgClient };
  }

  // prepare: false is required for Supavisor / PgBouncer transaction poolers
  const sql = postgres(connectionUrl, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
  });

  const db = drizzle(sql, { schema });
  globalThis.__kyberPgClient = sql;
  globalThis.__kyberPgDb = db;
  globalThis.__kyberPgUrl = connectionUrl;

  return { db, sql };
}
