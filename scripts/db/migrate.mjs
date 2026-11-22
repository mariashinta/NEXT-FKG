import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { assertDatabaseRole, databaseUrl, loadDatabaseEnvironment } from "./environment.mjs";

loadDatabaseEnvironment();

const migration = databaseUrl("DATABASE_MIGRATION_URL");

assertDatabaseRole(migration, "app_migrator", "DATABASE_MIGRATION_URL");

const client = postgres(migration.value, { max: 1 });
const migrationsFolder = fileURLToPath(new URL("../../src/server/db/migrations/", import.meta.url));

try {
  const [connection] = await client`SELECT current_user AS role`;

  if (connection.role !== "app_migrator") {
    throw new Error("Migrations must run with the dedicated app_migrator role");
  }

  await client`CREATE SCHEMA IF NOT EXISTS academic`;
  await migrate(drizzle(client), { migrationsFolder, migrationsSchema: "academic" });
  console.log("Database migrations applied.");
} finally {
  await client.end({ timeout: 5 });
}
