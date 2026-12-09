import { createHash, randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import {
  createLiveResetStackAdapter,
  type ResetActivePhase,
  type ResetStackAdapter,
} from "@/modules/system-operations";
import {
  pauseArchiveReconcilerForReset,
  resumeArchiveReconcilerAfterReset,
} from "@/server/archive";
import { readStackConfiguration } from "@/server/config";
import { closeDatabase } from "@/server/db/database";
import { applyOfficialMigrations, applyOfficialSeed } from "@/server/db/official-runners.mjs";
import { applicationWorkGate } from "@/server/system/work-gate";

const configuration = readStackConfiguration("test");

const managedEnvKeys = [
  "APP_ENV",
  "APP_ORIGIN",
  "APP_PORT",
  "ENABLE_RESET_API",
  "DATABASE_URL",
  "DATABASE_MIGRATION_URL",
  "RESET_CONTROL_DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_AUTH_ADMIN_KEY",
  "QA_SEED_ADMIN_EMAIL",
  "QA_SEED_ADMIN_PASSWORD",
  "S3_ENDPOINT",
  "S3_REGION",
  "S3_FORCE_PATH_STYLE",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "RESET_S3_ACCESS_KEY_ID",
  "RESET_S3_SECRET_ACCESS_KEY",
  "RESET_API_TOKEN",
  "RESET_STACK_ID",
] as const;

export function requiredTestEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is required for live reset execution stack tests.`);
  }

  return value;
}

export function captureManagedTestEnvironment(): () => void {
  const saved = new Map(managedEnvKeys.map((key) => [key, process.env[key]]));

  return () => {
    for (const [key, value] of saved) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  };
}

export function applyLiveResetTestEnvironment(
  overrides: Record<string, string | undefined> = {},
): void {
  Object.assign(process.env, {
    APP_ENV: "test",
    APP_ORIGIN: configuration.appOrigin,
    APP_PORT: configuration.appPort,
    ENABLE_RESET_API: "true",
    DATABASE_URL: configuration.databaseUrl,
    DATABASE_MIGRATION_URL: requiredTestEnv("DATABASE_MIGRATION_URL"),
    RESET_CONTROL_DATABASE_URL: requiredTestEnv("RESET_CONTROL_DATABASE_URL"),
    SUPABASE_URL: configuration.supabaseUrl,
    SUPABASE_PUBLISHABLE_KEY: configuration.supabasePublishableKey,
    SUPABASE_AUTH_ADMIN_KEY: requiredTestEnv("SUPABASE_AUTH_ADMIN_KEY"),
    QA_SEED_ADMIN_EMAIL: requiredTestEnv("QA_SEED_ADMIN_EMAIL"),
    QA_SEED_ADMIN_PASSWORD: requiredTestEnv("QA_SEED_ADMIN_PASSWORD"),
    S3_ENDPOINT: configuration.s3Endpoint,
    S3_REGION: configuration.s3Region,
    S3_FORCE_PATH_STYLE: String(configuration.s3ForcePathStyle),
    S3_BUCKET: configuration.s3Bucket,
    S3_ACCESS_KEY_ID: configuration.s3AccessKeyId,
    S3_SECRET_ACCESS_KEY: configuration.s3SecretAccessKey,
    RESET_S3_ACCESS_KEY_ID: requiredTestEnv("RESET_S3_ACCESS_KEY_ID"),
    RESET_S3_SECRET_ACCESS_KEY: requiredTestEnv("RESET_S3_SECRET_ACCESS_KEY"),
    RESET_API_TOKEN: requiredTestEnv("RESET_API_TOKEN"),
    RESET_STACK_ID: requiredTestEnv("RESET_STACK_ID"),
  });

  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

export async function polluteLiveTestStack(): Promise<{
  staleObjectKey: string;
  extraUserId: string;
  extraEmail: string;
}> {
  const migrationUrl = requiredTestEnv("DATABASE_MIGRATION_URL");
  const migrationSql = postgres(migrationUrl, { max: 1 });
  const programId = randomUUID();
  const suffix = randomUUID().replaceAll("-", "").slice(0, 8);

  try {
    await migrationSql`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES (${programId}, ${`RST-${suffix}`}, 'Prodi Kotor Reset', 'S2', 20)
    `;
  } finally {
    await migrationSql.end({ timeout: 5 });
  }

  const supabaseAdmin = createClient(
    configuration.supabaseUrl,
    requiredTestEnv("SUPABASE_AUTH_ADMIN_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const extraEmail = `stale-reset-${suffix}@example.test`;

  const created = await supabaseAdmin.auth.admin.createUser({
    email: extraEmail,
    password: `Reset-${randomUUID()}-9!`,
    email_confirm: true,
  });

  if (created.error || !created.data.user) {
    throw new Error("Could not create extra Auth user fixture for reset test.");
  }

  const publicAuthClient = createClient(
    configuration.supabaseUrl,
    configuration.supabasePublishableKey,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  for (let attempt = 0; attempt < 3; attempt += 1) {
    await publicAuthClient.auth.signInWithPassword({
      email: requiredTestEnv("QA_SEED_ADMIN_EMAIL"),
      password: "wrong-password-for-throttle-check",
    });
  }

  const staleObjectKey = `reset-dirty/${randomUUID()}.pdf`;
  const body = Buffer.from("%PDF-1.7 dirty reset archive");

  const s3Client = new S3Client({
    endpoint: configuration.s3Endpoint,
    region: configuration.s3Region,
    forcePathStyle: configuration.s3ForcePathStyle,
    maxAttempts: 1,
    credentials: {
      accessKeyId: configuration.s3AccessKeyId,
      secretAccessKey: configuration.s3SecretAccessKey,
    },
  });

  try {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: configuration.s3Bucket,
        Key: staleObjectKey,
        Body: body,
        ContentType: "application/pdf",
        ContentLength: body.byteLength,
        ContentMD5: createHash("md5").update(body).digest("base64"),
      }),
    );
  } finally {
    s3Client.destroy();
  }

  return { staleObjectKey, extraUserId: created.data.user.id, extraEmail };
}

export async function listLiveTestBucketKeys(): Promise<string[]> {
  const s3Client = new S3Client({
    endpoint: configuration.s3Endpoint,
    region: configuration.s3Region,
    forcePathStyle: configuration.s3ForcePathStyle,
    maxAttempts: 1,
    credentials: {
      accessKeyId: configuration.s3AccessKeyId,
      secretAccessKey: configuration.s3SecretAccessKey,
    },
  });

  try {
    const response = await s3Client.send(
      new ListObjectsV2Command({ Bucket: configuration.s3Bucket }),
    );

    return (response.Contents ?? [])
      .map((entry) => entry.Key)
      .filter((key): key is string => Boolean(key));
  } finally {
    s3Client.destroy();
  }
}

export function createTrackedLiveResetAdapter(options: {
  shouldFailStorage?: () => boolean;
  onPhaseExecuted?: (phase: ResetActivePhase) => Promise<void> | void;
  drainTimeoutMs?: number;
}): ResetStackAdapter {
  const base = createLiveResetStackAdapter({
    workGate: applicationWorkGate,
    pauseReconciler: pauseArchiveReconcilerForReset,
    resumeReconciler: resumeArchiveReconcilerAfterReset,
    closeAppDatabase: closeDatabase,
    applyOfficialMigrations,
    applyOfficialSeed,
    migrationsFolder: resolve(process.cwd(), "src/server/db/migrations"),
    drainTimeoutMs: options.drainTimeoutMs,
  });

  return {
    acquireExclusiveLock: (config, signal) => base.acquireExclusiveLock(config, signal),
    readControlState: (config, signal) => base.readControlState(config, signal),
    beginResetState: (config, seed, signal) => base.beginResetState(config, seed, signal),
    advancePhase: (config, seed, fromPhase, toPhase, signal) =>
      base.advancePhase(config, seed, fromPhase, toPhase, signal),
    completeResetState: (config, seed, signal) => base.completeResetState(config, seed, signal),
    async quiesceApplication(config) {
      await options.onPhaseExecuted?.("quiescing");
      await base.quiesceApplication(config);
    },
    async resetDatabase(config) {
      await options.onPhaseExecuted?.("database");
      await base.resetDatabase(config);
    },
    async resetAuth(config) {
      await options.onPhaseExecuted?.("auth");
      await base.resetAuth(config);
    },
    async resetStorage(config) {
      await options.onPhaseExecuted?.("storage");

      if (options.shouldFailStorage?.()) {
        throw new Error("Simulated live SeaweedFS outage during storage reset.");
      }

      await base.resetStorage(config);
    },
    async seedStack(config, seed) {
      await options.onPhaseExecuted?.("seeding");
      await base.seedStack(config, seed);
    },
    async verifyStack(config, seed) {
      await options.onPhaseExecuted?.("verification");
      await base.verifyStack(config, seed);
    },
    resumeApplication: (config) => base.resumeApplication(config),
  };
}

export async function resetControlRowToIdle(): Promise<void> {
  const bootstrapSql = postgres(requiredTestEnv("DATABASE_BOOTSTRAP_URL"), { max: 1 });

  try {
    await bootstrapSql`
      UPDATE ops.reset_state
      SET maintenance = false, seed_profile = NULL, phase = 'idle'
      WHERE id = 1
    `;
  } finally {
    await bootstrapSql.end({ timeout: 5 });
  }
}
