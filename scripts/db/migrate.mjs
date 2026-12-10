import { fileURLToPath } from "node:url";
import { applyOfficialMigrations } from "../../src/server/db/official-runners.mjs";
import { assertDatabaseRole, databaseUrl, loadDatabaseEnvironment } from "./environment.mjs";

loadDatabaseEnvironment();

const migration = databaseUrl("DATABASE_MIGRATION_URL");

assertDatabaseRole(migration, "app_migrator", "DATABASE_MIGRATION_URL");

const migrationsFolder = fileURLToPath(new URL("../../src/server/db/migrations/", import.meta.url));

await applyOfficialMigrations({
  connectionString: migration.value,
  migrationsFolder,
  resetSchema: false,
});

console.log("Database migrations applied.");
