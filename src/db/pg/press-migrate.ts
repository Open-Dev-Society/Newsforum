import { existsSync } from "node:fs";
import { loadEnvConfig } from "@next/env";
import { getDb } from "@/db";
import { pressMigration } from "../press-schema";
import { communityMigration } from "./community-schema";
import { onNeon } from "./neon";
import { getPgDb } from "./index";

async function main() {
  loadEnvConfig(process.cwd());
  const mode = process.argv[2];
  if (!["schema", "import"].includes(mode)) throw new Error("Specify schema or import.");
  if (
    mode === "import" &&
    (!process.env.DATABASE_PATH?.trim() || !existsSync(process.env.DATABASE_PATH.trim()))
  )
    throw Error("Set DATABASE_PATH to an existing SQLite file before importing.");
  const { sql } = getPgDb(process.env.NEON_DATABASE_URL?.trim() || undefined);
  try {
    await sql.begin(async (tx) => {
      if (onNeon()) await tx.unsafe(communityMigration);
      await tx.unsafe(pressMigration);
      if (mode !== "import") return;
      const { sqlite } = getDb();
      const publication = [
        "subscribers",
        "sponsor_inquiries",
        "newsletter_deliveries",
        "desk_editions",
        "desk_slots",
        "desk_orders",
        "desk_clicks",
        "desk_feedback",
        "desk_settings",
        "desk_rewards",
      ];
      // Never transfer local credentials, guest identifiers, or private member data across identity providers.
      const publicContent = ["stories", "comments", "polls", "market_snapshots", "sync_runs"];
      const tables = [...publication, ...(onNeon() ? publicContent : [])];
      const target = (table: string) =>
        (publicContent.includes(table) ? "community." : "press.") + table;
      for (const table of tables) {
        await tx.unsafe("LOCK TABLE " + target(table) + " IN SHARE ROW EXCLUSIVE MODE");
        if ((await tx.unsafe("SELECT 1 FROM " + target(table) + " LIMIT 1")).length)
          throw new Error("Destination is not empty. Import cancelled.");
      }
      const snapshot = sqlite.transaction(() =>
        tables.map(
          (table) =>
            sqlite.prepare("SELECT * FROM " + table).all() as Record<
              string,
              string | number | null
            >[],
        ),
      )();
      for (const [i, table] of Array.from(tables.entries())) {
        const dest = target(table);
        const rows = snapshot[i];
        if (!rows.length) continue;
        const names = Object.keys(rows[0]).filter((n) => n !== "member_id");
        if (!names.every((n) => /^[a-z_]+$/.test(n))) throw new Error("Unexpected source column");
        for (let start = 0; start < rows.length; start += 250) {
          const batch = rows.slice(start, start + 250);
          const params = batch.flatMap((row) => names.map((n) => row[n]));
          const values = batch
            .map(
              (_, j) => "(" + names.map((_, k) => "$" + (j * names.length + k + 1)).join(",") + ")",
            )
            .join(",");
          await tx.unsafe(
            "INSERT INTO " + dest + " (" + names.join(",") + ") VALUES " + values,
            params,
          );
        }
        if (
          publicContent.includes(table) ||
          ["subscribers", "sponsor_inquiries", "desk_editions"].includes(table)
        )
          await tx.unsafe(
            `SELECT setval(pg_get_serial_sequence('${dest}','id'),COALESCE(MAX(id),0)+1,false) FROM ${dest}`,
          );
        console.log(dest, rows.length);
      }
    });
  } finally {
    await sql.end();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
