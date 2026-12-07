import postgres from "postgres";
import {
  assertDatabaseRole,
  assertLocalDatabaseEnvironment,
  assertSameDatabaseTarget,
  databaseUrl,
  loadDatabaseEnvironment,
} from "./environment.mjs";

loadDatabaseEnvironment();

assertLocalDatabaseEnvironment();

const bootstrap = databaseUrl("DATABASE_BOOTSTRAP_URL");
const runtime = databaseUrl("DATABASE_URL");
const migration = databaseUrl("DATABASE_MIGRATION_URL");
const archiveReconciler = databaseUrl("ARCHIVE_RECONCILER_DATABASE_URL");

assertDatabaseRole(bootstrap, "postgres", "DATABASE_BOOTSTRAP_URL");

assertDatabaseRole(runtime, "app_runtime", "DATABASE_URL");

assertDatabaseRole(migration, "app_migrator", "DATABASE_MIGRATION_URL");

assertDatabaseRole(archiveReconciler, "app_archive_reconciler", "ARCHIVE_RECONCILER_DATABASE_URL");

assertSameDatabaseTarget([bootstrap, runtime, migration, archiveReconciler]);

const client = postgres(bootstrap.value, { max: 1 });

async function executeFormatted(format, firstValue, secondValue) {
  const [result] =
    await client`SELECT format(${format}::text, ${firstValue}::text, ${secondValue}::text) AS statement`;

  await client.unsafe(result.statement);
}

async function assertLeastPrivilege(role) {
  const [security] = await client`
    SELECT rolsuper, rolcreatedb, rolcreaterole, rolinherit, rolreplication, rolbypassrls
    FROM pg_roles
    WHERE rolname = ${role}
  `;

  if (
    security.rolsuper ||
    security.rolcreatedb ||
    security.rolcreaterole ||
    security.rolinherit ||
    security.rolreplication ||
    security.rolbypassrls
  ) {
    throw new Error(`${role} has elevated privileges; provision it with a privileged local role`);
  }
}

try {
  const [database] = await client`SELECT current_database() AS name`;

  if (database.name !== bootstrap.database) {
    throw new Error("DATABASE_BOOTSTRAP_URL database does not match its URL path");
  }

  for (const [role, password] of [
    ["app_runtime", runtime.password],
    ["app_migrator", migration.password],
    ["app_archive_reconciler", archiveReconciler.password],
  ]) {
    const [existing] =
      await client`SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = ${role}) AS present`;

    if (existing.present) {
      await assertLeastPrivilege(role);
      await executeFormatted("ALTER ROLE %I WITH LOGIN PASSWORD %L", role, password);
    } else {
      await executeFormatted(
        "CREATE ROLE %I WITH LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS",
        role,
        password,
      );
    }

    await assertLeastPrivilege(role);
  }

  await executeFormatted("GRANT CONNECT ON DATABASE %I TO %I", bootstrap.database, "app_runtime");
  await executeFormatted(
    "GRANT CONNECT, CREATE ON DATABASE %I TO %I",
    bootstrap.database,
    "app_migrator",
  );
  await executeFormatted(
    "GRANT CONNECT ON DATABASE %I TO %I",
    bootstrap.database,
    "app_archive_reconciler",
  );
  await client`GRANT USAGE ON SCHEMA auth TO app_migrator`;
  await client`GRANT REFERENCES ON TABLE auth.users TO app_migrator`;

  console.log(
    "Provisioned app_runtime, app_migrator, and app_archive_reconciler with separate credentials.",
  );
} finally {
  await client.end({ timeout: 5 });
}
