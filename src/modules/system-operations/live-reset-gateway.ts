import postgres from "postgres";
import { z } from "zod";
import {
  combineAbortSignal,
  verifyLiveAuthTarget,
  verifyLiveStorageTarget,
} from "./live-reset-auth-storage";
import type {
  ResetControlReadResult,
  ResetRuntimeEnvironment,
  ResetTargetCheckResult,
  ResetTargetGateway,
} from "./reset-types";

const DEFAULT_GATEWAY_TIMEOUT_MS = 2_000;
const postgresErrorSchema = z.object({ code: z.string() });

function postgresErrorCode(error: Error): string | undefined {
  const parsed = postgresErrorSchema.safeParse(error);

  return parsed.success ? parsed.data.code : undefined;
}

async function withPostgresClient<ResultValue>(
  databaseUrl: string,
  timeoutMs: number,
  signal: AbortSignal | undefined,
  run: (client: postgres.Sql, combinedSignal: AbortSignal) => Promise<ResultValue>,
): Promise<ResultValue> {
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
    return await run(client, combinedSignal);
  } finally {
    combinedSignal.removeEventListener("abort", abortConnection);
    await client.end({ timeout: combinedSignal.aborted ? 0 : 2 });
  }
}

async function queryDatabaseName(
  databaseUrl: string,
  timeoutMs: number,
  signal: AbortSignal | undefined,
): Promise<
  { status: "ok"; databaseName: string } | { status: "mismatch" } | { status: "unavailable" }
> {
  try {
    const rows = await withPostgresClient(
      databaseUrl,
      timeoutMs,
      signal,
      (client, combinedSignal) =>
        client<{ database_name: string }[]>`
        SELECT current_database() AS database_name
      `.signal(combinedSignal),
    );

    if (rows.length === 0) return { status: "mismatch" };

    return { status: "ok", databaseName: rows[0].database_name };
  } catch (error) {
    if (error instanceof Error) {
      const code = postgresErrorCode(error);

      if (code === "28P01" || code === "28000" || code === "3D000") {
        return { status: "mismatch" };
      }
    }

    return { status: "unavailable" };
  }
}

function databaseNameFromUrl(rawUrl: string): string {
  return decodeURIComponent(new URL(rawUrl).pathname.replace(/^\//, ""));
}

export function createLiveResetGateway(options?: { probeTimeoutMs?: number }): ResetTargetGateway {
  const timeoutMs = options?.probeTimeoutMs ?? DEFAULT_GATEWAY_TIMEOUT_MS;

  return {
    async readControlState(
      config: ResetRuntimeEnvironment,
      signal?: AbortSignal,
    ): Promise<ResetControlReadResult> {
      if (!config.resetControlDatabaseUrl) return { status: "uninitialized" };

      try {
        const result = await withPostgresClient(
          config.resetControlDatabaseUrl,
          timeoutMs,
          signal,
          async (client, combinedSignal) => {
            const dbRows = await client<{ database_name: string }[]>`
              SELECT current_database() AS database_name
            `.signal(combinedSignal);

            const controlRows = await client<{ stack_id: string }[]>`
              SELECT stack_id
              FROM ops.reset_state
              WHERE id = 1
            `.signal(combinedSignal);

            return { dbRows, controlRows };
          },
        );

        if (result.dbRows.length === 0 || result.controlRows.length === 0) {
          return { status: "uninitialized" };
        }

        return {
          status: "ok",
          stackId: result.controlRows[0].stack_id,
          databaseName: result.dbRows[0].database_name,
        };
      } catch (error) {
        if (error instanceof Error) {
          const code = postgresErrorCode(error);

          if (code === "42P01" || code === "3F000" || code === "28P01" || code === "28000") {
            return { status: "uninitialized" };
          }
        }

        return { status: "unavailable" };
      }
    },

    async verifyDatabaseTargets(
      config: ResetRuntimeEnvironment,
      signal?: AbortSignal,
    ): Promise<ResetTargetCheckResult> {
      if (!config.databaseUrl || !config.databaseMigrationUrl) return { status: "mismatch" };

      const expectedDatabaseName = databaseNameFromUrl(config.databaseUrl);

      const [runtimeResult, migrationResult] = await Promise.all([
        queryDatabaseName(config.databaseUrl, timeoutMs, signal),
        queryDatabaseName(config.databaseMigrationUrl, timeoutMs, signal),
      ]);

      if (runtimeResult.status === "unavailable" || migrationResult.status === "unavailable") {
        return { status: "unavailable" };
      }

      if (runtimeResult.status === "mismatch" || migrationResult.status === "mismatch") {
        return { status: "mismatch" };
      }

      if (
        runtimeResult.databaseName !== expectedDatabaseName ||
        migrationResult.databaseName !== expectedDatabaseName
      ) {
        return { status: "mismatch" };
      }

      return { status: "ok" };
    },

    verifyAuthTarget(config, signal) {
      return verifyLiveAuthTarget(config, timeoutMs, signal);
    },

    verifyStorageTarget(config, signal) {
      return verifyLiveStorageTarget(config, timeoutMs, signal);
    },
  };
}
