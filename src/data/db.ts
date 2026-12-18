import { PGlite } from "@electric-sql/pglite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import postgres from "postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("缺少 DATABASE_URL 環境變數");

const makePostgresDatabase = (client: ReturnType<typeof postgres>) => drizzlePostgres(client, { schema });
export type Database = ReturnType<typeof makePostgresDatabase>;

type DatabaseGlobals = {
  postgresClient?: ReturnType<typeof postgres>;
  pgliteClient?: PGlite;
};

const databaseGlobals = globalThis as unknown as DatabaseGlobals;
const usePglite = connectionString.startsWith("pglite:");
let database: Database;
let close: () => Promise<void>;

if (usePglite) {
  const dataDirectory = connectionString.slice("pglite:".length) || "./.data/pglite";
  mkdirSync(dirname(resolve(dataDirectory)), { recursive: true });
  const client = databaseGlobals.pgliteClient ?? new PGlite(dataDirectory);
  if (process.env.NODE_ENV !== "production") databaseGlobals.pgliteClient = client;
  database = drizzlePglite(client, { schema }) as unknown as Database;
  close = () => client.close();
} else {
  const client = databaseGlobals.postgresClient ?? postgres(connectionString, { max: 10, prepare: false });
  if (process.env.NODE_ENV !== "production") databaseGlobals.postgresClient = client;
  database = makePostgresDatabase(client);
  close = () => client.end();
}

export const db = database;
export const closeDatabase = () => close();
