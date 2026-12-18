import { neonPool, onNeon } from "@/db/pg/neon";
import { getDb } from "@/db";
import { getPgDb } from "@/db/pg";
import { randomBytes } from "node:crypto";

export const postgresEnabled = () => onNeon() || process.env.PUBLICATION_STORE === "postgres";
export const secret = () => randomBytes(32).toString("hex");
export const utc = () => new Date().toISOString();
export class InputError extends Error {}
export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new InputError(message);
}
type Value = string | number | null;
export function pgText(query: string) {
  let i = 0;
  return query.replace(/\?/g, () => "$" + ++i);
}
// Queries contain only fixed SQL and bound parameters. Qualify the schema for poolers.
export async function rows<T = Record<string, string | number>>(
  query: string,
  params: Value[] = [],
): Promise<T[]> {
  if (onNeon()) return (await neonPool().query(pgText(query), params)).rows as T[];
  if (postgresEnabled()) {
    return Array.from(await getPgDb().sql.unsafe(pgText(query), params)) as T[];
  }
  if (process.env.VERCEL && !process.env.DATABASE_PATH?.trim())
    throw new Error("Configure durable publication storage before running on Vercel.");
  const statement = getDb().sqlite.prepare(query.replaceAll("press.", ""));
  if (statement.reader) return statement.all(...params) as T[];
  statement.run(...params);
  return [];
}
export async function one<T = Record<string, string | number>>(
  query: string,
  params: Value[] = [],
) {
  return (await rows<T>(query, params))[0] as T | undefined;
}
export async function setting(key: string) {
  return (await one<{ value: string }>("SELECT value FROM press.desk_settings WHERE name=?", [key]))
    ?.value;
}
export function adminIds() {
  return (process.env.PUBLICATION_ADMIN_IDS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
export function isInternal(email: string) {
  return (
    /@(example\.(org|com|net)|localhost|[^@]+\.test)$/i.test(email) ||
    (process.env.PUBLICATION_STAFF_EMAILS || "")
      .toLowerCase()
      .split(",")
      .map((s) => s.trim())
      .includes(email.toLowerCase())
  );
}
