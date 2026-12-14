import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { readEnvironment } from "@/server/config";
import { closeResetControlPool } from "@/server/system/work-gate";
import * as archiveSchema from "./archive-schema";
import * as attendanceSchema from "./attendance-schema";
import * as coreSchema from "./schema";

const schema = { ...coreSchema, ...archiveSchema, ...attendanceSchema };

export type Database = PostgresJsDatabase<typeof schema>;

export type DatabaseTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

let client: ReturnType<typeof postgres> | undefined;
let database: Database | undefined;

export function getDatabase(): Database {
  if (database) return database;

  const { DATABASE_URL: connectionString } = readEnvironment();

  if (!connectionString) {
    throw new Error("DATABASE_URL is required for database access");
  }

  client = postgres(connectionString, { max: 10, idle_timeout: 20 });
  database = drizzle(client, { schema });

  return database;
}

export async function closeDatabase(): Promise<void> {
  await closeResetControlPool();

  if (!client) return;

  const activeClient = client;
  client = undefined;
  database = undefined;

  await activeClient.end({ timeout: 5 });
}
