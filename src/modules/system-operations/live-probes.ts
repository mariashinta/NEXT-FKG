import { HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";
import postgres from "postgres";
import { readEnvironment, readResetControlDatabaseUrl } from "@/server/config";
import { DEFAULT_HEALTH_PROBE_TIMEOUT_MS } from "./health";
import type { HealthProbeOptions, HealthProbes } from "./types";

function combineAbortSignal(timeoutMs: number, signal?: AbortSignal): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);

  return signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
}

async function runPostgresProbe<Row extends postgres.MaybeRow>(
  databaseUrl: string,
  timeoutMs: number,
  signal: AbortSignal | undefined,
  executeQuery: (client: postgres.Sql, combinedSignal: AbortSignal) => Promise<Row[]>,
): Promise<Row[]> {
  const combinedSignal = combineAbortSignal(timeoutMs, signal);
  const connectTimeoutSeconds = Math.max(1, Math.ceil(timeoutMs / 1_000));

  const client = postgres(databaseUrl, {
    max: 1,
    connect_timeout: connectTimeoutSeconds,
    connection: { statement_timeout: timeoutMs },
  });

  const abortConnection = () => {
    void client.end({ timeout: 0 });
  };

  combinedSignal.addEventListener("abort", abortConnection, { once: true });

  try {
    return await executeQuery(client, combinedSignal);
  } finally {
    combinedSignal.removeEventListener("abort", abortConnection);
    await client.end({ timeout: combinedSignal.aborted ? 0 : 2 });
  }
}

export function createLiveHealthProbes(options?: HealthProbeOptions): HealthProbes {
  const timeoutMs = options?.probeTimeoutMs ?? DEFAULT_HEALTH_PROBE_TIMEOUT_MS;

  return {
    async postgres(signal) {
      const databaseUrl = readEnvironment().DATABASE_URL;

      if (!databaseUrl) {
        throw new Error("DATABASE_URL is not configured.");
      }

      await runPostgresProbe(databaseUrl, timeoutMs, signal, (client, combinedSignal) =>
        client`select 1`.signal(combinedSignal),
      );
    },
    async supabaseAuth(signal) {
      const environment = readEnvironment();

      if (!environment.SUPABASE_URL || !environment.SUPABASE_PUBLISHABLE_KEY) {
        throw new Error("Supabase Auth is not configured.");
      }

      const url = new URL("/auth/v1/health", environment.SUPABASE_URL);

      const response = await fetch(url, {
        headers: { apikey: environment.SUPABASE_PUBLISHABLE_KEY },
        cache: "no-store",
        signal: combineAbortSignal(timeoutMs, signal),
      });

      try {
        if (!response.ok) {
          throw new Error("Supabase Auth health probe failed.");
        }
      } finally {
        await response.body?.cancel();
      }
    },
    async seaweedfs(signal) {
      const environment = readEnvironment();

      if (
        !environment.S3_ENDPOINT ||
        !environment.S3_REGION ||
        !environment.S3_BUCKET ||
        !environment.S3_ACCESS_KEY_ID ||
        !environment.S3_SECRET_ACCESS_KEY
      ) {
        throw new Error("SeaweedFS is not configured.");
      }

      const client = new S3Client({
        endpoint: environment.S3_ENDPOINT,
        region: environment.S3_REGION,
        forcePathStyle: environment.S3_FORCE_PATH_STYLE === "true",
        maxAttempts: 1,
        credentials: {
          accessKeyId: environment.S3_ACCESS_KEY_ID,
          secretAccessKey: environment.S3_SECRET_ACCESS_KEY,
        },
      });

      try {
        await client.send(new HeadBucketCommand({ Bucket: environment.S3_BUCKET }), {
          abortSignal: combineAbortSignal(timeoutMs, signal),
        });
      } finally {
        client.destroy();
      }
    },
    async isMaintenance(signal) {
      const environment = readEnvironment();

      if (environment.APP_ENV !== "test") {
        return false;
      }

      const resetControlDatabaseUrl = readResetControlDatabaseUrl();

      if (!resetControlDatabaseUrl) {
        if (environment.ENABLE_RESET_API === "true") {
          throw new Error("RESET_CONTROL_DATABASE_URL is not configured.");
        }

        return false;
      }

      const rows = await runPostgresProbe(
        resetControlDatabaseUrl,
        timeoutMs,
        signal,
        (client, combinedSignal) =>
          client<{ maintenance: boolean }[]>`
            SELECT maintenance
            FROM ops.reset_state
            WHERE id = 1
          `.signal(combinedSignal),
      );

      if (rows.length === 0) {
        throw new Error("Test stack reset state is not initialized.");
      }

      return Boolean(rows[0].maintenance);
    },
  };
}
