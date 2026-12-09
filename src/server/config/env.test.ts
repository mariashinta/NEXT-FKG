import { describe, expect, it } from "vitest";
import {
  readArchiveReconcilerDatabaseUrl,
  readEnvironment,
  readResetControlDatabaseUrl,
  readResetEnvironment,
  readStackConfiguration,
} from "./env";

const testStackEnvironment = {
  APP_ENV: "test",
  APP_ORIGIN: "http://127.0.0.1:3100",
  APP_PORT: "3100",
  DATABASE_URL: "postgresql://app_runtime:local-runtime-pw@127.0.0.1:55322/postgres",
  DATABASE_MIGRATION_URL: "postgresql://app_migrator:local-migration-pw@127.0.0.1:55322/postgres",
  ARCHIVE_RECONCILER_DATABASE_URL:
    "postgresql://app_archive_reconciler:local-only-reconciler-password@127.0.0.1:55322/postgres",
  RESET_CONTROL_DATABASE_URL:
    "postgresql://app_reset_control:local-only-reset-password@127.0.0.1:55322/postgres",
  RESET_API_TOKEN: "local-only-reset-token",
  RESET_STACK_ID: "next-fkg-test-local",
  RESET_S3_ACCESS_KEY_ID: "nextfkg-test-reset",
  RESET_S3_SECRET_ACCESS_KEY: "local-only-test-reset-secret",
  SUPABASE_URL: "http://127.0.0.1:55321",
  SUPABASE_PUBLISHABLE_KEY: "local-publishable-key",
  SUPABASE_AUTH_ADMIN_KEY: "local-auth-admin-key",
  S3_ENDPOINT: "http://127.0.0.1:8334",
  S3_REGION: "us-east-1",
  S3_FORCE_PATH_STYLE: "true",
  S3_BUCKET: "arsip-fkg-test",
  S3_ACCESS_KEY_ID: "nextfkg-test",
  S3_SECRET_ACCESS_KEY: "local-only-test-secret",
  S3_PROVISIONER_ACCESS_KEY_ID: "nextfkg-test-admin",
  S3_PROVISIONER_SECRET_ACCESS_KEY: "local-only-test-admin-secret",
};

function withEnvironment(environment: Record<string, string>, run: () => void): void {
  const previousValues = new Map<string, string | undefined>();

  for (const [name, value] of Object.entries(environment)) {
    previousValues.set(name, process.env[name]);
    process.env[name] = value;
  }

  try {
    run();
  } finally {
    for (const [name, value] of previousValues) {
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
  }
}

describe("application environment", () => {
  it("does not expose provisioner or reset credentials through general application config", () => {
    withEnvironment(testStackEnvironment, () => {
      expect(readEnvironment()).not.toHaveProperty("S3_PROVISIONER_SECRET_ACCESS_KEY");
      expect(readEnvironment()).not.toHaveProperty("ARCHIVE_RECONCILER_DATABASE_URL");
      expect(readEnvironment()).not.toHaveProperty("RESET_CONTROL_DATABASE_URL");
      expect(readEnvironment()).not.toHaveProperty("RESET_STACK_ID");
      expect(readEnvironment()).not.toHaveProperty("RESET_S3_ACCESS_KEY_ID");
      expect(readEnvironment()).not.toHaveProperty("RESET_S3_SECRET_ACCESS_KEY");

      const stackConfiguration = readStackConfiguration("test");

      expect(stackConfiguration).not.toHaveProperty("s3ProvisionerAccessKeyId");
      expect(stackConfiguration).not.toHaveProperty("s3ProvisionerSecretAccessKey");
    });
  });

  it("SEC-11 reads isolated reset configuration separately from general application config", () => {
    withEnvironment({ ...testStackEnvironment, ENABLE_RESET_API: "true" }, () => {
      const resetEnvironment = readResetEnvironment();

      expect(resetEnvironment).toMatchObject({
        appEnv: "test",
        enableResetApi: true,
        appOrigin: testStackEnvironment.APP_ORIGIN,
        appPort: testStackEnvironment.APP_PORT,
        resetStackId: testStackEnvironment.RESET_STACK_ID,
        resetApiToken: testStackEnvironment.RESET_API_TOKEN,
        resetControlDatabaseUrl: testStackEnvironment.RESET_CONTROL_DATABASE_URL,
        resetS3AccessKeyId: testStackEnvironment.RESET_S3_ACCESS_KEY_ID,
        resetS3SecretAccessKey: testStackEnvironment.RESET_S3_SECRET_ACCESS_KEY,
      });
    });
  });

  it("SEC-11 reads and validates ARCHIVE_RECONCILER_DATABASE_URL separately from application config", () => {
    withEnvironment(testStackEnvironment, () => {
      expect(readArchiveReconcilerDatabaseUrl()).toBe(
        testStackEnvironment.ARCHIVE_RECONCILER_DATABASE_URL,
      );
    });

    withEnvironment(
      { ...testStackEnvironment, ARCHIVE_RECONCILER_DATABASE_URL: "not-a-url" },
      () => {
        expect(() => readArchiveReconcilerDatabaseUrl()).toThrow("Invalid URL");
      },
    );

    withEnvironment({ ...testStackEnvironment, ARCHIVE_RECONCILER_DATABASE_URL: "" }, () => {
      expect(readArchiveReconcilerDatabaseUrl()).toBeUndefined();
    });
  });

  it("SEC-11 reads and validates RESET_CONTROL_DATABASE_URL separately from application config", () => {
    withEnvironment(testStackEnvironment, () => {
      expect(readResetControlDatabaseUrl()).toBe(testStackEnvironment.RESET_CONTROL_DATABASE_URL);
    });

    withEnvironment(
      { ...testStackEnvironment, RESET_CONTROL_DATABASE_URL: "http://127.0.0.1:55322/postgres" },
      () => {
        expect(() => readResetControlDatabaseUrl()).toThrow(
          "RESET_CONTROL_DATABASE_URL must be a PostgreSQL URL.",
        );
      },
    );

    withEnvironment({ ...testStackEnvironment, RESET_CONTROL_DATABASE_URL: "   " }, () => {
      expect(readResetControlDatabaseUrl()).toBeUndefined();
    });
  });
});
