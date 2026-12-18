import { randomBytes, randomUUID } from "node:crypto";
import { sql } from "kysely";
import { community } from "@/db/community";
import { onNeon } from "@/db/pg/neon";
import { digest } from "./member";
import { maxKeys, rateLimit, type KeySummary } from "./agent-api";

const summary = ["id", "name", "suffix", "createdAt", "lastUsed"] as const;

export function listKeys(owner: string): Promise<KeySummary[]> {
  return community()
    .selectFrom("agentKeys")
    .select(summary)
    .where("owner", "=", owner)
    .orderBy("createdAt", "desc")
    .execute();
}

export function createKey(owner: string, name: string) {
  return community()
    .transaction()
    .execute(async (tx) => {
      if (onNeon()) await sql`select pg_advisory_xact_lock(hashtext(${owner}))`.execute(tx);
      const { n } = await tx
        .selectFrom("agentKeys")
        .select((eb) => eb.fn.countAll().as("n"))
        .where("owner", "=", owner)
        .executeTakeFirstOrThrow();
      if (Number(n) >= maxKeys) return null;
      const secret = "dl_" + randomBytes(32).toString("hex");
      const key = await tx
        .insertInto("agentKeys")
        .values({
          id: randomUUID(),
          owner,
          name,
          digest: digest(secret),
          suffix: secret.slice(-6),
          createdAt: new Date().toISOString(),
        })
        .returning(summary)
        .executeTakeFirstOrThrow();
      return { key, secret };
    });
}

export async function authorizeAgent(request: Request) {
  const token = /^Bearer (dl_[a-f0-9]{64})$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return 401;
  const db = community();
  const now = Date.now();
  const minute = Math.floor(now / 60000);
  const hash = digest(token);
  const updated = await db
    .updateTable("agentKeys")
    .set({
      requests: sql<number>`case when "window"=${minute} then requests+1 else 1 end`,
      window: minute,
      lastUsed: new Date(now).toISOString(),
    })
    .where("digest", "=", hash)
    .where((eb) => eb.or([eb("window", "!=", minute), eb("requests", "<", rateLimit)]))
    .returning("id")
    .executeTakeFirst();
  if (updated) return 200;
  return (await db
    .selectFrom("agentKeys")
    .select("id")
    .where("digest", "=", hash)
    .executeTakeFirst())
    ? 429
    : 401;
}
