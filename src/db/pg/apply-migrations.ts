import fs from "node:fs";
import path from "node:path";
import { getPgDb } from "./index";
import { loadEnvLocalIfPresent, migrateSqliteToPostgres } from "./migrate-from-sqlite";

export async function applyPgMigrations(): Promise<{
  applied: string[];
  tables: string[];
}> {
  const { sql } = getPgDb();
  const migrationsDir = path.resolve(process.cwd(), "src/db/pg/migrations");
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const ddl = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    await sql.unsafe(ddl);
  }

  const rows = await sql<Array<{ tablename: string }>>`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename
  `;

  return {
    applied: files,
    tables: rows.map((r) => r.tablename),
  };
}

if (require.main === module) {
  loadEnvLocalIfPresent();
  const shouldMigrateData = process.argv.includes("--with-data");
  applyPgMigrations()
    .then(async (res) => {
      console.log("Applied migrations:", res.applied);
      console.log(`Public tables (${res.tables.length}):`, res.tables.join(", "));
      if (shouldMigrateData) {
        const summary = await migrateSqliteToPostgres({ dryRun: false });
        console.log("SQLite -> Postgres migration:", JSON.stringify(summary, null, 2));
      }
      const { sql } = getPgDb();
      await sql.end();
    })
    .catch((err) => {
      console.error("Failed to apply Supabase PostgreSQL migrations:", err);
      process.exit(1);
    });
}
