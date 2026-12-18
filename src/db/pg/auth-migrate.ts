import { loadEnvConfig } from "@next/env";
import { getMigrations } from "better-auth/db/migration";
import { authOptions, closeAuth } from "@/lib/auth/server";

async function main() {
  loadEnvConfig(process.cwd());
  if (!process.env.NEON_DATABASE_URL?.trim() && process.argv[2] !== "local")
    throw Error("Set NEON_DATABASE_URL or explicitly select local SQLite.");
  if (process.argv[2] === "local" && process.env.NEON_DATABASE_URL)
    throw Error("Unset NEON_DATABASE_URL for local SQLite.");
  const plan = await getMigrations(authOptions());
  if (plan.schemaProblems.length) throw new Error(plan.schemaProblems.join("\n"));
  await plan.runMigrations();
  console.log("Better Auth schema ready.");
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(closeAuth);
