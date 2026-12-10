import {
  constantTimeEqual,
  isTestResetRuntimeActive,
  parseResetRequestBody,
  verifyResetBearerToken,
  verifyResetLoopbackAndOrigin,
} from "./reset-request-validation";
import { verifyResetTargetConfiguration } from "./reset-target-validation";
import type {
  ResetHandlerDependencies,
  ResetRuntimeEnvironment,
  ResetSeedProfile,
  ResetTargetCheckResult,
  ResetTargetGateway,
} from "./reset-types";

const DEFAULT_RESET_VERIFY_TIMEOUT_MS = 3_000;

function jsonError(code: string, message: string, status: number, phase?: string): Response {
  const error = phase ? { code, message, phase } : { code, message };

  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

function defaultResetExecutor(_seed: ResetSeedProfile): Promise<Response> {
  return Promise.resolve(
    jsonError(
      "DEPENDENCY_UNAVAILABLE",
      "Pemulihan stack belum tersedia. Ulangi dengan profil seed yang sama setelah stack disiapkan.",
      503,
      "database",
    ),
  );
}

async function verifyTargetStep(
  check: Promise<ResetTargetCheckResult>,
  phase: "database" | "auth" | "storage",
  unavailableMessage: string,
  mismatchMessage: string,
): Promise<Response | null> {
  const result = await check;

  if (result.status === "unavailable") {
    return jsonError("DEPENDENCY_UNAVAILABLE", unavailableMessage, 503, phase);
  }

  if (result.status === "mismatch") {
    return jsonError("FORBIDDEN", mismatchMessage, 403);
  }

  return null;
}

async function verifyLiveStackTargets(
  gateway: ResetTargetGateway,
  config: ResetRuntimeEnvironment,
  expectedDatabaseName: string,
  timeoutMs: number,
): Promise<Response | null> {
  const signal = AbortSignal.timeout(timeoutMs);
  const controlState = await gateway.readControlState(config, signal);

  if (controlState.status === "unavailable") {
    return jsonError(
      "DEPENDENCY_UNAVAILABLE",
      "Pemeriksaan status stack uji gagal. Ulangi reset dengan profil seed yang sama.",
      503,
      "database",
    );
  }

  if (
    controlState.status === "uninitialized" ||
    !config.resetStackId ||
    !constantTimeEqual(config.resetStackId, controlState.stackId) ||
    controlState.databaseName !== expectedDatabaseName
  ) {
    return jsonError("FORBIDDEN", "Identitas atau target stack uji tidak cocok.", 403);
  }

  const databaseFailure = await verifyTargetStep(
    gateway.verifyDatabaseTargets(config, signal),
    "database",
    "Koneksi target basis data uji gagal. Ulangi reset dengan profil seed yang sama.",
    "Target basis data tidak cocok dengan stack uji.",
  );

  if (databaseFailure) return databaseFailure;

  const authFailure = await verifyTargetStep(
    gateway.verifyAuthTarget(config, signal),
    "auth",
    "Koneksi proyek Auth uji gagal. Ulangi reset dengan profil seed yang sama.",
    "Target proyek Auth tidak cocok dengan stack uji.",
  );

  if (authFailure) return authFailure;

  return verifyTargetStep(
    gateway.verifyStorageTarget(config, signal),
    "storage",
    "Koneksi bucket penyimpanan uji gagal. Ulangi reset dengan profil seed yang sama.",
    "Target bucket penyimpanan tidak cocok dengan stack uji.",
  );
}

export function createResetHandler(
  dependencies: ResetHandlerDependencies,
): (request: Request) => Promise<Response> {
  const timeoutMs = dependencies.probeTimeoutMs ?? DEFAULT_RESET_VERIFY_TIMEOUT_MS;
  const executeReset = dependencies.executeReset ?? defaultResetExecutor;

  return async (request: Request): Promise<Response> => {
    const config = dependencies.readConfig();

    if (!isTestResetRuntimeActive(config)) {
      return jsonError("NOT_FOUND", "Rute tidak tersedia.", 404);
    }

    if (!verifyResetLoopbackAndOrigin(request, config)) {
      return jsonError("FORBIDDEN", "Akses ditolak.", 403);
    }

    if (!verifyResetBearerToken(request, config.resetApiToken)) {
      return jsonError("UNAUTHENTICATED", "Token tidak sah.", 401);
    }

    const bodyResult = await parseResetRequestBody(request);

    if (!bodyResult.ok) {
      return jsonError("VALIDATION_ERROR", bodyResult.message, 400);
    }

    const targetConfig = verifyResetTargetConfiguration(config);

    if (!targetConfig.ok) {
      return jsonError("FORBIDDEN", "Konfigurasi target stack uji tidak cocok.", 403);
    }

    const liveFailure = await verifyLiveStackTargets(
      dependencies.gateway,
      config,
      targetConfig.databaseName,
      timeoutMs,
    );

    if (liveFailure) return liveFailure;

    return executeReset(bodyResult.seed, config);
  };
}
