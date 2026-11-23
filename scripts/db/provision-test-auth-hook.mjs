import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import {
  assertDatabaseRole,
  assertLocalDatabaseEnvironment,
  databaseUrl,
  loadDatabaseEnvironment,
} from "./environment.mjs";

loadDatabaseEnvironment(["--env-file", ".env.test.local"]);

assertLocalDatabaseEnvironment();

if (process.env.APP_ENV !== "test") {
  throw new Error("The Auth password-attempt hook is restricted to the test stack");
}

const bootstrap = databaseUrl("DATABASE_BOOTSTRAP_URL");

assertDatabaseRole(bootstrap, "postgres", "DATABASE_BOOTSTRAP_URL");

if (bootstrap.parsed.hostname !== "127.0.0.1" || bootstrap.parsed.port !== "55322") {
  throw new Error("The Auth password-attempt hook requires the local test database");
}

const migrationPath = fileURLToPath(
  new URL("../../test/stack/supabase/password-verification-hook.sql", import.meta.url),
);

const migration = await readFile(migrationPath, "utf8");

const client = postgres(bootstrap.value, { max: 1 });

try {
  await client.unsafe(migration);
  console.log("Provisioned the local test Auth password-attempt hook.");
} finally {
  await client.end({ timeout: 5 });
}
