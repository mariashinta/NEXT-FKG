import { HeadBucketCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import postgres from "postgres";
import { probeDependencies } from "./health";
import type { ResetRuntimeEnvironment, ResetSeedProfile } from "./reset-types";

const SEED_USER_IDS: Record<ResetSeedProfile, string> = {
  dev: "10000000-0000-4000-8000-000000000001",
  qa: "10000000-0000-4000-8000-000000000002",
};

export function createS3StorageClient(
  endpoint: string,
  region: string,
  forcePathStyle: boolean,
  accessKeyId: string,
  secretAccessKey: string,
): S3Client {
  return new S3Client({
    endpoint,
    region,
    forcePathStyle,
    maxAttempts: 1,
    credentials: { accessKeyId, secretAccessKey },
  });
}

async function verifyRuntimeDependencies(
  config: ResetRuntimeEnvironment,
  probeTimeoutMs: number,
): Promise<void> {
  const readiness = await probeDependencies(
    {
      async postgres(signal) {
        if (!config.databaseUrl) throw new Error("DATABASE_URL is not configured.");

        const client = postgres(config.databaseUrl, {
          max: 1,
          connect_timeout: Math.max(1, Math.ceil(probeTimeoutMs / 1_000)),
          connection: { statement_timeout: probeTimeoutMs },
        });

        try {
          await client`SELECT 1`.signal(signal);
        } finally {
          await client.end({ timeout: signal?.aborted ? 0 : 2 });
        }
      },
      async supabaseAuth(signal) {
        if (!config.supabaseUrl || !config.supabasePublishableKey) {
          throw new Error("Supabase Auth is not configured.");
        }

        const response = await fetch(new URL("/auth/v1/health", config.supabaseUrl), {
          headers: { apikey: config.supabasePublishableKey },
          cache: "no-store",
          signal,
        });

        try {
          if (!response.ok) throw new Error("Supabase Auth health probe failed.");
        } finally {
          await response.body?.cancel();
        }
      },
      async seaweedfs(signal) {
        if (
          !config.s3Endpoint ||
          !config.s3Region ||
          !config.s3Bucket ||
          !config.s3AccessKeyId ||
          !config.s3SecretAccessKey
        ) {
          throw new Error("SeaweedFS is not configured.");
        }

        const client = createS3StorageClient(
          config.s3Endpoint,
          config.s3Region,
          config.s3ForcePathStyle === "true",
          config.s3AccessKeyId,
          config.s3SecretAccessKey,
        );

        try {
          await client.send(new HeadBucketCommand({ Bucket: config.s3Bucket }), {
            abortSignal: signal,
          });
        } finally {
          client.destroy();
        }
      },
    },
    { probeTimeoutMs },
  );

  if (!readiness.ready) {
    throw new Error("Dependency readiness probes failed during reset verification.");
  }
}

async function verifySeededAdminProfile(
  migrationUrl: string,
  seed: ResetSeedProfile,
  probeTimeoutMs: number,
): Promise<void> {
  const migrationClient = postgres(migrationUrl, {
    max: 1,
    connect_timeout: Math.max(1, Math.ceil(probeTimeoutMs / 1_000)),
    connection: { statement_timeout: probeTimeoutMs },
  });

  try {
    const rows = await migrationClient<{ role: string }[]>`
      SELECT role
      FROM academic.profiles
      WHERE id = ${SEED_USER_IDS[seed]}
    `;

    if (rows.length !== 1 || rows[0].role !== "admin") {
      throw new Error("Seeded administrator profile is missing after reset.");
    }
  } finally {
    await migrationClient.end({ timeout: 2 });
  }
}

async function verifyRuntimeBucketEmpty(
  config: ResetRuntimeEnvironment,
  probeTimeoutMs: number,
): Promise<void> {
  if (
    !config.s3Endpoint ||
    !config.s3Region ||
    !config.s3Bucket ||
    !config.s3AccessKeyId ||
    !config.s3SecretAccessKey
  ) {
    throw new Error("Runtime storage configuration is incomplete.");
  }

  const runtimeS3Client = createS3StorageClient(
    config.s3Endpoint,
    config.s3Region,
    config.s3ForcePathStyle === "true",
    config.s3AccessKeyId,
    config.s3SecretAccessKey,
  );

  try {
    const remaining = await runtimeS3Client.send(
      new ListObjectsV2Command({ Bucket: config.s3Bucket, MaxKeys: 1 }),
      { abortSignal: AbortSignal.timeout(probeTimeoutMs) },
    );

    if ((remaining.Contents?.length ?? 0) > 0) {
      throw new Error("Test archive bucket is not empty after storage reset.");
    }
  } finally {
    runtimeS3Client.destroy();
  }
}

export async function verifyResetStackReadiness(
  config: ResetRuntimeEnvironment,
  seed: ResetSeedProfile,
  probeTimeoutMs: number,
): Promise<void> {
  if (!config.databaseMigrationUrl) {
    throw new Error("DATABASE_MIGRATION_URL is required for reset verification.");
  }

  await verifyRuntimeDependencies(config, probeTimeoutMs);
  await verifySeededAdminProfile(config.databaseMigrationUrl, seed, probeTimeoutMs);
  await verifyRuntimeBucketEmpty(config, probeTimeoutMs);
}
