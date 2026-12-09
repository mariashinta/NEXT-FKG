import type { ResetRuntimeEnvironment } from "./index";

export function validTestResetEnvironment(
  overrides: Partial<ResetRuntimeEnvironment> = {},
): ResetRuntimeEnvironment {
  return {
    appEnv: "test",
    enableResetApi: true,
    appOrigin: "http://127.0.0.1:3100",
    appPort: "3100",
    databaseUrl: "postgresql://app_runtime:runtime-secret@127.0.0.1:55322/postgres",
    databaseMigrationUrl: "postgresql://app_migrator:migrator-secret@127.0.0.1:55322/postgres",
    resetControlDatabaseUrl:
      "postgresql://app_reset_control:control-secret@127.0.0.1:55322/postgres",
    supabaseUrl: "http://127.0.0.1:55321",
    supabasePublishableKey: "sb_publishable_test_key",
    supabaseAuthAdminKey: "sb_secret_test_admin_key",
    s3Endpoint: "http://127.0.0.1:8334",
    s3Region: "us-east-1",
    s3ForcePathStyle: "true",
    s3Bucket: "arsip-fkg-test",
    s3AccessKeyId: "nextfkg-test",
    s3SecretAccessKey: "local-only-test-secret",
    resetS3AccessKeyId: "nextfkg-test-reset",
    resetS3SecretAccessKey: "local-only-test-reset-secret",
    resetApiToken: "local-only-test-reset-token",
    resetStackId: "next-fkg-test-local",
    ...overrides,
  };
}

export function validResetRequest(
  url = "http://127.0.0.1:3100/admin/reset-state",
  options: {
    headers?: Record<string, string>;
    body?: string;
  } = {},
): Request {
  return new Request(url, {
    method: "POST",
    headers: {
      authorization: "Bearer local-only-test-reset-token",
      "content-type": "application/json",
      origin: "http://127.0.0.1:3100",
      ...options.headers,
    },
    body: options.body ?? JSON.stringify({ seed: "qa" }),
  });
}
