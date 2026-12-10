import { applyOfficialSeed } from "../../src/server/db/official-runners.mjs";
import {
  assertDatabaseRole,
  assertLocalDatabaseEnvironment,
  databaseUrl,
  getArgument,
  loadDatabaseEnvironment,
} from "./environment.mjs";

const args = process.argv.slice(2);
const profile = getArgument(args, "--profile");

if (profile !== "dev" && profile !== "qa") {
  throw new Error("Choose a seed profile with --profile dev or --profile qa");
}

loadDatabaseEnvironment(args, profile);

assertLocalDatabaseEnvironment();

const expectedEnvironment = profile === "dev" ? "local" : "test";

if ((process.env.APP_ENV ?? "local") !== expectedEnvironment) {
  throw new Error(`The ${profile} seed requires APP_ENV=${expectedEnvironment}`);
}

const migration = databaseUrl("DATABASE_MIGRATION_URL");

assertDatabaseRole(migration, "app_migrator", "DATABASE_MIGRATION_URL");

const emailVariable = profile === "dev" ? "DEV_SEED_ADMIN_EMAIL" : "QA_SEED_ADMIN_EMAIL";
const passwordVariable = profile === "dev" ? "DEV_SEED_ADMIN_PASSWORD" : "QA_SEED_ADMIN_PASSWORD";

const result = await applyOfficialSeed({
  profile,
  connectionString: migration.value,
  supabaseUrl: process.env.SUPABASE_URL ?? "",
  supabaseAuthAdminKey: process.env.SUPABASE_AUTH_ADMIN_KEY ?? "",
  email: process.env[emailVariable],
  password: process.env[passwordVariable],
});

console.log(`Seeded the ${profile} Administrator profile for ${result.email}.`);
