import postgres from "postgres";
import { z } from "zod";
import { combineAbortSignal } from "./live-reset-auth-storage";
import type {
  ResetActivePhase,
  ResetControlStateReadResult,
  ResetExclusiveLockResult,
  ResetPhaseTransitionResult,
  ResetRuntimeEnvironment,
  ResetSeedProfile,
} from "./reset-types";

const DEFAULT_CONTROL_TIMEOUT_MS = 3_000;
const RESET_LOCK_KEY_1 = 0x4e455854;
const RESET_LOCK_KEY_2 = 0x52535431;

const controlRowSchema = z.object({
  stack_id: z.string(),
  maintenance: z.boolean(),
  seed_profile: z.enum(["dev", "qa"]).nullable(),
  phase: z.enum(["idle", "quiescing", "database", "auth", "storage", "seeding", "verification"]),
});

let activeInProcessResetLock = false;

async function withControlClient<ResultValue>(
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

export async function acquireLiveResetExclusiveLock(
  config: ResetRuntimeEnvironment,
  signal?: AbortSignal,
  timeoutMs = DEFAULT_CONTROL_TIMEOUT_MS,
): Promise<ResetExclusiveLockResult> {
  if (!config.resetControlDatabaseUrl) {
    return { status: "unavailable" };
  }

  if (activeInProcessResetLock) {
    return { status: "conflict" };
  }

  activeInProcessResetLock = true;
  const combinedSignal = combineAbortSignal(timeoutMs, signal);
  const connectTimeoutSeconds = Math.max(1, Math.ceil(timeoutMs / 1_000));

  const lockClient = postgres(config.resetControlDatabaseUrl, {
    max: 1,
    connect_timeout: connectTimeoutSeconds,
    connection: { statement_timeout: timeoutMs },
  });

  try {
    const [row] = await lockClient<{ acquired: boolean }[]>`
      SELECT pg_try_advisory_lock(${RESET_LOCK_KEY_1}::int4, ${RESET_LOCK_KEY_2}::int4) AS acquired
    `.signal(combinedSignal);

    if (!row?.acquired) {
      activeInProcessResetLock = false;
      await lockClient.end({ timeout: 2 });

      return { status: "conflict" };
    }

    let released = false;

    return {
      status: "acquired",
      release: async () => {
        if (released) return;

        released = true;

        try {
          await lockClient`
            SELECT pg_advisory_unlock(${RESET_LOCK_KEY_1}::int4, ${RESET_LOCK_KEY_2}::int4)
          `;
        } catch {
          // PostgreSQL releases the session advisory lock automatically when the connection closes.
        } finally {
          try {
            await lockClient.end({ timeout: 2 });
          } finally {
            activeInProcessResetLock = false;
          }
        }
      },
    };
  } catch {
    activeInProcessResetLock = false;

    try {
      await lockClient.end({ timeout: 0 });
    } catch {
      // Preserve unavailable outcome if connection teardown fails.
    }

    return { status: "unavailable" };
  }
}

export async function readLiveResetControlState(
  config: ResetRuntimeEnvironment,
  signal?: AbortSignal,
  timeoutMs = DEFAULT_CONTROL_TIMEOUT_MS,
): Promise<ResetControlStateReadResult> {
  if (!config.resetControlDatabaseUrl) return { status: "uninitialized" };

  try {
    const rows = await withControlClient(
      config.resetControlDatabaseUrl,
      timeoutMs,
      signal,
      (client, combinedSignal) =>
        client`
          SELECT stack_id, maintenance, seed_profile, phase
          FROM ops.reset_state
          WHERE id = 1
        `.signal(combinedSignal),
    );

    if (rows.length === 0) return { status: "uninitialized" };

    const parsed = controlRowSchema.safeParse(rows[0]);

    if (!parsed.success) return { status: "unavailable" };

    return {
      status: "ok",
      state: {
        stackId: parsed.data.stack_id,
        maintenance: parsed.data.maintenance,
        seedProfile: parsed.data.seed_profile,
        phase: parsed.data.phase,
      },
    };
  } catch {
    return { status: "unavailable" };
  }
}

export async function beginLiveResetState(
  config: ResetRuntimeEnvironment,
  seed: ResetSeedProfile,
  signal?: AbortSignal,
  timeoutMs = DEFAULT_CONTROL_TIMEOUT_MS,
): Promise<ResetPhaseTransitionResult> {
  if (!config.resetControlDatabaseUrl || !config.resetStackId) {
    return { status: "unavailable" };
  }

  const stackId = config.resetStackId;

  try {
    const rows = await withControlClient(
      config.resetControlDatabaseUrl,
      timeoutMs,
      signal,
      (client, combinedSignal) =>
        client<{ id: number }[]>`
          UPDATE ops.reset_state
          SET
            maintenance = true,
            seed_profile = ${seed},
            phase = 'quiescing',
            updated_at = now()
          WHERE id = 1
            AND stack_id = ${stackId}
            AND phase = 'idle'
            AND (maintenance = false OR seed_profile IS NULL OR seed_profile = ${seed})
          RETURNING id
        `.signal(combinedSignal),
    );

    return rows.length === 1 ? { status: "ok" } : { status: "conflict" };
  } catch {
    return { status: "unavailable" };
  }
}

export async function advanceLiveResetPhase(
  config: ResetRuntimeEnvironment,
  seed: ResetSeedProfile,
  fromPhase: ResetActivePhase,
  toPhase: ResetActivePhase,
  signal?: AbortSignal,
  timeoutMs = DEFAULT_CONTROL_TIMEOUT_MS,
): Promise<ResetPhaseTransitionResult> {
  if (!config.resetControlDatabaseUrl || !config.resetStackId) {
    return { status: "unavailable" };
  }

  const stackId = config.resetStackId;

  try {
    const rows = await withControlClient(
      config.resetControlDatabaseUrl,
      timeoutMs,
      signal,
      (client, combinedSignal) =>
        client<{ id: number }[]>`
          UPDATE ops.reset_state
          SET
            phase = ${toPhase},
            updated_at = now()
          WHERE id = 1
            AND stack_id = ${stackId}
            AND maintenance = true
            AND seed_profile = ${seed}
            AND phase = ${fromPhase}
          RETURNING id
        `.signal(combinedSignal),
    );

    return rows.length === 1 ? { status: "ok" } : { status: "conflict" };
  } catch {
    return { status: "unavailable" };
  }
}

export async function completeLiveResetState(
  config: ResetRuntimeEnvironment,
  seed: ResetSeedProfile,
  signal?: AbortSignal,
  timeoutMs = DEFAULT_CONTROL_TIMEOUT_MS,
): Promise<ResetPhaseTransitionResult> {
  if (!config.resetControlDatabaseUrl || !config.resetStackId) {
    return { status: "unavailable" };
  }

  const stackId = config.resetStackId;

  try {
    const rows = await withControlClient(
      config.resetControlDatabaseUrl,
      timeoutMs,
      signal,
      (client, combinedSignal) =>
        client<{ id: number }[]>`
          UPDATE ops.reset_state
          SET
            maintenance = false,
            seed_profile = NULL,
            phase = 'idle',
            updated_at = now()
          WHERE id = 1
            AND stack_id = ${stackId}
            AND maintenance = true
            AND seed_profile = ${seed}
            AND phase = 'verification'
          RETURNING id
        `.signal(combinedSignal),
    );

    return rows.length === 1 ? { status: "ok" } : { status: "conflict" };
  } catch {
    return { status: "unavailable" };
  }
}
