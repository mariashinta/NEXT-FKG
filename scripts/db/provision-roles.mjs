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
const isTestEnvironment = process.env.APP_ENV === "test";

const resetControl =
  isTestEnvironment && process.env.RESET_CONTROL_DATABASE_URL
    ? databaseUrl("RESET_CONTROL_DATABASE_URL")
    : undefined;

const resetStackId = process.env.RESET_STACK_ID?.trim();

assertDatabaseRole(bootstrap, "postgres", "DATABASE_BOOTSTRAP_URL");

assertDatabaseRole(runtime, "app_runtime", "DATABASE_URL");

assertDatabaseRole(migration, "app_migrator", "DATABASE_MIGRATION_URL");

assertDatabaseRole(archiveReconciler, "app_archive_reconciler", "ARCHIVE_RECONCILER_DATABASE_URL");

if (resetControl) {
  assertDatabaseRole(resetControl, "app_reset_control", "RESET_CONTROL_DATABASE_URL");

  if (!resetStackId) {
    throw new Error("RESET_STACK_ID is required when RESET_CONTROL_DATABASE_URL is configured");
  }

  if (resetControl.password === runtime.password || resetControl.password === migration.password) {
    throw new Error(
      "RESET_CONTROL_DATABASE_URL must use a separate password from runtime/migrator",
    );
  }
}

assertSameDatabaseTarget(
  resetControl
    ? [bootstrap, runtime, migration, archiveReconciler, resetControl]
    : [bootstrap, runtime, migration, archiveReconciler],
);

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

async function provisionLeastPrivilegeRole(role, password) {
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

async function provisionTestResetControl(databaseName, stackId) {
  await executeFormatted("GRANT CONNECT ON DATABASE %I TO %I", databaseName, "app_reset_control");
  await client`CREATE SCHEMA IF NOT EXISTS ops`;
  await client`REVOKE ALL ON SCHEMA ops FROM PUBLIC`;
  await client`GRANT USAGE ON SCHEMA ops TO app_reset_control`;
  await client`
    CREATE TABLE IF NOT EXISTS ops.reset_state (
      id smallint PRIMARY KEY,
      stack_id text NOT NULL,
      maintenance boolean NOT NULL DEFAULT false,
      seed_profile text,
      phase text NOT NULL DEFAULT 'idle',
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT reset_state_singleton_check CHECK (id = 1),
      CONSTRAINT reset_state_stack_id_not_empty CHECK (length(btrim(stack_id)) > 0),
      CONSTRAINT reset_state_seed_profile_allowed
        CHECK (seed_profile IS NULL OR seed_profile IN ('dev', 'qa')),
      CONSTRAINT reset_state_phase_allowed
        CHECK (phase IN ('idle', 'quiescing', 'database', 'auth', 'storage', 'seeding', 'verification'))
    )
  `;
  await client`REVOKE ALL ON TABLE ops.reset_state FROM PUBLIC`;
  await client`GRANT SELECT, INSERT, UPDATE ON TABLE ops.reset_state TO app_reset_control`;
  await client`
    INSERT INTO ops.reset_state (id, stack_id, maintenance, seed_profile, phase)
    VALUES (1, ${stackId}, false, NULL, 'idle')
    ON CONFLICT (id) DO UPDATE
      SET stack_id = EXCLUDED.stack_id,
          updated_at = now()
  `;
}

try {
  const [database] = await client`SELECT current_database() AS name`;

  if (database.name !== bootstrap.database) {
    throw new Error("DATABASE_BOOTSTRAP_URL database does not match its URL path");
  }

  const roleEntries = [
    ["app_runtime", runtime.password],
    ["app_migrator", migration.password],
    ["app_archive_reconciler", archiveReconciler.password],
  ];

  if (resetControl) {
    roleEntries.push(["app_reset_control", resetControl.password]);
  }

  for (const [role, password] of roleEntries) {
    await provisionLeastPrivilegeRole(role, password);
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

  if (resetControl && resetStackId) {
    await provisionTestResetControl(bootstrap.database, resetStackId);
  }

  console.log(
    resetControl
      ? "Provisioned app_runtime, app_migrator, app_archive_reconciler, and app_reset_control with separate credentials."
      : "Provisioned app_runtime, app_migrator, and app_archive_reconciler with separate credentials.",
  );
} finally {
  await client.end({ timeout: 5 });
}
