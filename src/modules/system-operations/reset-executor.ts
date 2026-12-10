import { constantTimeEqual } from "./reset-request-validation";
import type {
  ResetActivePhase,
  ResetExecutionHandler,
  ResetPhaseTransitionResult,
  ResetRuntimeEnvironment,
  ResetSeedProfile,
  ResetStackAdapter,
} from "./reset-types";

const PHASE_FAILURE_MESSAGES: Record<ResetActivePhase, string> = {
  quiescing: "Penjagaan jeda aplikasi gagal. Ulangi reset dengan profil seed yang sama.",
  database: "Pemulihan basis data gagal. Ulangi reset dengan profil seed yang sama.",
  auth: "Pemulihan autentikasi gagal. Ulangi reset dengan profil seed yang sama.",
  storage: "Pemulihan penyimpanan gagal. Ulangi reset dengan profil seed yang sama.",
  seeding: "Pemulihan seeding gagal. Ulangi reset dengan profil seed yang sama.",
  verification: "Verifikasi kesiapan stack uji gagal. Ulangi reset dengan profil seed yang sama.",
};

const ORDERED_EXECUTION_PHASES: readonly ResetActivePhase[] = [
  "quiescing",
  "database",
  "auth",
  "storage",
  "seeding",
  "verification",
];

function jsonResetError(
  code: string,
  message: string,
  status: number,
  phase?: ResetActivePhase,
): Response {
  const error = phase ? { code, message, phase } : { code, message };

  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

function transitionFailureResponse(
  result: ResetPhaseTransitionResult,
  phase: ResetActivePhase,
): Response | null {
  if (result.status === "ok") return null;

  if (result.status === "conflict") {
    return jsonResetError(
      "RESET_CONFLICT",
      "Status pemulihan reset tidak sesuai urutan atau bentrok dengan profil seed aktif.",
      409,
    );
  }

  return jsonResetError("DEPENDENCY_UNAVAILABLE", PHASE_FAILURE_MESSAGES[phase], 503, phase);
}

async function runPhaseAction(
  adapter: ResetStackAdapter,
  config: ResetRuntimeEnvironment,
  seed: ResetSeedProfile,
  phase: ResetActivePhase,
): Promise<void> {
  if (phase === "quiescing") {
    await adapter.quiesceApplication(config);

    return;
  }

  if (phase === "database") {
    await adapter.resetDatabase(config);

    return;
  }

  if (phase === "auth") {
    await adapter.resetAuth(config);

    return;
  }

  if (phase === "storage") {
    await adapter.resetStorage(config);

    return;
  }

  if (phase === "seeding") {
    await adapter.seedStack(config, seed);

    return;
  }

  await adapter.verifyStack(config, seed);
}

async function executePhasePipeline(
  adapter: ResetStackAdapter,
  config: ResetRuntimeEnvironment,
  seed: ResetSeedProfile,
  startPhase: ResetActivePhase,
): Promise<Response> {
  const startIndex = ORDERED_EXECUTION_PHASES.indexOf(startPhase);

  for (let index = startIndex; index < ORDERED_EXECUTION_PHASES.length; index += 1) {
    const currentPhase = ORDERED_EXECUTION_PHASES[index];

    try {
      await runPhaseAction(adapter, config, seed, currentPhase);
    } catch {
      return jsonResetError(
        "DEPENDENCY_UNAVAILABLE",
        PHASE_FAILURE_MESSAGES[currentPhase],
        503,
        currentPhase,
      );
    }

    const nextPhase = ORDERED_EXECUTION_PHASES[index + 1];

    if (!nextPhase) continue;

    const advance = await adapter.advancePhase(config, seed, currentPhase, nextPhase);
    const failure = transitionFailureResponse(advance, currentPhase);

    if (failure) return failure;
  }

  const completion = await adapter.completeResetState(config, seed);
  const completionFailure = transitionFailureResponse(completion, "verification");

  if (completionFailure) return completionFailure;

  await adapter.resumeApplication(config);

  return Response.json(
    { status: "ready", seed },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

type EntryPhaseDecision =
  | { ok: true; startPhase: ResetActivePhase; needsBegin: boolean }
  | { ok: false; response: Response };

function resolveEntryPhase(
  state: { maintenance: boolean; seedProfile: ResetSeedProfile | null; phase: string },
  requestedSeed: ResetSeedProfile,
): EntryPhaseDecision {
  if (state.phase === "idle") {
    if (state.maintenance && state.seedProfile !== null && state.seedProfile !== requestedSeed) {
      return {
        ok: false,
        response: jsonResetError(
          "RESET_CONFLICT",
          "Terdapat pemulihan reset tertunda untuk profil seed lain. Ulangi reset dengan profil seed yang sama.",
          409,
        ),
      };
    }

    return { ok: true, startPhase: "quiescing", needsBegin: true };
  }

  if (!state.maintenance || state.seedProfile === null || state.seedProfile !== requestedSeed) {
    return {
      ok: false,
      response: jsonResetError(
        "RESET_CONFLICT",
        "Terdapat pemulihan reset tertunda atau status fase tidak sesuai. Ulangi reset dengan profil seed yang sama.",
        409,
      ),
    };
  }

  const activePhase = ORDERED_EXECUTION_PHASES.find((phase) => phase === state.phase);

  if (!activePhase) {
    return {
      ok: false,
      response: jsonResetError("RESET_CONFLICT", "Status fase pemulihan tidak dikenal.", 409),
    };
  }

  return { ok: true, startPhase: activePhase, needsBegin: false };
}

async function prepareAndRunReset(
  adapter: ResetStackAdapter,
  config: ResetRuntimeEnvironment,
  seed: ResetSeedProfile,
): Promise<Response> {
  const controlResult = await adapter.readControlState(config);

  if (controlResult.status !== "ok") {
    return jsonResetError(
      "DEPENDENCY_UNAVAILABLE",
      PHASE_FAILURE_MESSAGES.quiescing,
      503,
      "quiescing",
    );
  }

  if (
    !config.resetStackId ||
    !constantTimeEqual(config.resetStackId, controlResult.state.stackId)
  ) {
    return jsonResetError("FORBIDDEN", "Identitas atau target stack uji tidak cocok.", 403);
  }

  const entry = resolveEntryPhase(controlResult.state, seed);

  if (!entry.ok) return entry.response;

  if (entry.needsBegin) {
    const beginResult = await adapter.beginResetState(config, seed);
    const beginFailure = transitionFailureResponse(beginResult, "quiescing");

    if (beginFailure) return beginFailure;
  } else if (entry.startPhase !== "quiescing") {
    try {
      await adapter.quiesceApplication(config);
    } catch {
      return jsonResetError(
        "DEPENDENCY_UNAVAILABLE",
        PHASE_FAILURE_MESSAGES[entry.startPhase],
        503,
        entry.startPhase,
      );
    }
  }

  return executePhasePipeline(adapter, config, seed, entry.startPhase);
}

export function createResumableResetExecutor(adapter: ResetStackAdapter): ResetExecutionHandler {
  return async (seed: ResetSeedProfile, config: ResetRuntimeEnvironment): Promise<Response> => {
    const lock = await adapter.acquireExclusiveLock(config);

    if (lock.status === "conflict") {
      return jsonResetError(
        "RESET_CONFLICT",
        "Reset stack uji sedang berjalan. Tunggu hingga selesai sebelum memulai reset baru.",
        409,
      );
    }

    if (lock.status !== "acquired") {
      return jsonResetError(
        "DEPENDENCY_UNAVAILABLE",
        PHASE_FAILURE_MESSAGES.quiescing,
        503,
        "quiescing",
      );
    }

    try {
      return await prepareAndRunReset(adapter, config, seed);
    } finally {
      await lock.release();
    }
  };
}
