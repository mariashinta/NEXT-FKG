import type { ResetRuntimeEnvironment } from "./reset-types";

const TEST_DATABASE_PORT = "55322";
const TEST_SUPABASE_PORT = "55321";
const TEST_STORAGE_PORT = "8334";
const TEST_ARCHIVE_BUCKET = "arsip-fkg-test";

const loopbackHostnames = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

const forbiddenStackIds = new Set([
  "next-fkg",
  "next-fkg-work",
  "work",
  "local",
  "production",
  "prod",
]);

const workS3Defaults = new Set(["nextfkg-work", "local-only-work-secret"]);

type ParsedDatabaseTarget = {
  hostname: string;
  port: string;
  databaseName: string;
  username: string;
  password: string;
  search: string;
};

function parseLoopbackHttpTarget(rawUrl: string | undefined, expectedPort: string): boolean {
  if (!rawUrl) return false;

  try {
    const parsed = new URL(rawUrl);

    return (
      parsed.protocol === "http:" &&
      loopbackHostnames.has(parsed.hostname.toLowerCase()) &&
      parsed.port === expectedPort &&
      parsed.pathname === "/" &&
      parsed.search === "" &&
      parsed.hash === ""
    );
  } catch {
    return false;
  }
}

function isPostgresProtocol(protocol: string): boolean {
  return protocol === "postgres:" || protocol === "postgresql:";
}

function parseTestDatabaseTarget(
  rawUrl: string | undefined,
  expectedUsername: string,
): ParsedDatabaseTarget | null {
  if (!rawUrl) return null;

  try {
    const parsed = new URL(rawUrl);

    if (!isPostgresProtocol(parsed.protocol)) return null;

    const hostname = parsed.hostname.toLowerCase();
    const port = parsed.port || "5432";
    const databaseName = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
    const username = decodeURIComponent(parsed.username);
    const password = decodeURIComponent(parsed.password);

    const validTarget =
      loopbackHostnames.has(hostname) && port === TEST_DATABASE_PORT && databaseName.length > 0;

    if (!validTarget || username !== expectedUsername || password.length === 0) {
      return null;
    }

    return { hostname, port, databaseName, username, password, search: parsed.search };
  } catch {
    return null;
  }
}

function hasMatchingDatabaseLocation(
  runtime: ParsedDatabaseTarget,
  migration: ParsedDatabaseTarget,
  control: ParsedDatabaseTarget,
): boolean {
  const sameHost = runtime.hostname === migration.hostname && runtime.hostname === control.hostname;
  const samePort = runtime.port === migration.port && runtime.port === control.port;

  const sameDb =
    runtime.databaseName === migration.databaseName &&
    runtime.databaseName === control.databaseName;

  const sameSearch = runtime.search === migration.search && runtime.search === control.search;

  return sameHost && samePort && sameDb && sameSearch;
}

function hasDistinctDatabasePasswords(
  runtime: ParsedDatabaseTarget,
  migration: ParsedDatabaseTarget,
  control: ParsedDatabaseTarget,
): boolean {
  return (
    runtime.password !== migration.password &&
    runtime.password !== control.password &&
    migration.password !== control.password
  );
}

function verifyDatabaseConfiguration(
  config: ResetRuntimeEnvironment,
): { ok: true; databaseName: string } | { ok: false } {
  const runtime = parseTestDatabaseTarget(config.databaseUrl, "app_runtime");
  const migration = parseTestDatabaseTarget(config.databaseMigrationUrl, "app_migrator");
  const control = parseTestDatabaseTarget(config.resetControlDatabaseUrl, "app_reset_control");

  if (!runtime || !migration || !control) return { ok: false };

  if (
    !hasMatchingDatabaseLocation(runtime, migration, control) ||
    !hasDistinctDatabasePasswords(runtime, migration, control)
  ) {
    return { ok: false };
  }

  return { ok: true, databaseName: runtime.databaseName };
}

function verifyAuthConfiguration(config: ResetRuntimeEnvironment): boolean {
  if (!parseLoopbackHttpTarget(config.supabaseUrl, TEST_SUPABASE_PORT)) return false;

  if (!config.supabasePublishableKey || !config.supabaseAuthAdminKey) return false;

  if (config.supabasePublishableKey === config.supabaseAuthAdminKey) return false;

  return (
    config.supabaseAuthAdminKey !== config.resetApiToken &&
    config.supabasePublishableKey !== config.resetApiToken
  );
}

function hasDistinctTestStorageCredentials(config: ResetRuntimeEnvironment): boolean {
  const { s3AccessKeyId, s3SecretAccessKey, resetS3AccessKeyId, resetS3SecretAccessKey } = config;

  if (!s3AccessKeyId || !s3SecretAccessKey || !resetS3AccessKeyId || !resetS3SecretAccessKey) {
    return false;
  }

  const credentials = [
    s3AccessKeyId,
    s3SecretAccessKey,
    resetS3AccessKeyId,
    resetS3SecretAccessKey,
  ];

  if (credentials.some((value) => workS3Defaults.has(value))) return false;

  return resetS3AccessKeyId !== s3AccessKeyId && resetS3SecretAccessKey !== s3SecretAccessKey;
}

function verifyStorageConfiguration(config: ResetRuntimeEnvironment): boolean {
  if (!parseLoopbackHttpTarget(config.s3Endpoint, TEST_STORAGE_PORT)) return false;

  if (config.s3ForcePathStyle !== "true" || config.s3Bucket !== TEST_ARCHIVE_BUCKET) return false;

  if (!config.s3Region) return false;

  return hasDistinctTestStorageCredentials(config);
}

function verifyStackIdentityConfiguration(config: ResetRuntimeEnvironment): boolean {
  const stackId = config.resetStackId;

  if (!stackId || forbiddenStackIds.has(stackId.toLowerCase())) return false;

  return /^[a-z0-9][a-z0-9-]{2,63}$/.test(stackId);
}

export function verifyResetTargetConfiguration(
  config: ResetRuntimeEnvironment,
): { ok: true; databaseName: string } | { ok: false } {
  if (!verifyStackIdentityConfiguration(config)) return { ok: false };

  if (!verifyAuthConfiguration(config) || !verifyStorageConfiguration(config)) {
    return { ok: false };
  }

  return verifyDatabaseConfiguration(config);
}
