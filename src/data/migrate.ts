import { PGlite } from "@electric-sql/pglite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import postgres from "postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import { migrate as migratePostgres } from "drizzle-orm/postgres-js/migrator";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("缺少 DATABASE_URL");

  if (connectionString.startsWith("pglite:")) {
    const dataDirectory = connectionString.slice("pglite:".length) || "./.data/pglite";
    mkdirSync(dirname(resolve(dataDirectory)), { recursive: true });
    const client = new PGlite(dataDirectory);
    await migratePglite(drizzlePglite(client), { migrationsFolder: "drizzle" });
    await client.close();
    console.log("PGlite demo migrations completed.");
    return;
  }

  const client = postgres(connectionString, { max: 1 });
  await migratePostgres(drizzlePostgres(client), { migrationsFolder: "drizzle" });
  await client.end();
  console.log("PostgreSQL migrations completed.");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
