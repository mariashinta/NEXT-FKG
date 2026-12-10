import { DEFAULT_HEALTH_PROBE_TIMEOUT_MS } from "./health";
import {
  acquireLiveResetExclusiveLock,
  advanceLiveResetPhase,
  beginLiveResetState,
  completeLiveResetState,
  readLiveResetControlState,
} from "./live-reset-control";
import { clearTestAuthAccounts, emptyTestStorageBucket } from "./live-reset-steps";
import { verifyResetStackReadiness } from "./live-reset-verification";
import type { ResetRuntimeEnvironment, ResetSeedProfile, ResetStackAdapter } from "./reset-types";
import type { WorkGate } from "./work-gate";

const DEFAULT_DRAIN_TIMEOUT_MS = 5_000;
const DEFAULT_PHASE_TIMEOUT_MS = 15_000;

export type OfficialMigrationRunner = (options: {
  connectionString: string;
  migrationsFolder: string;
  resetSchema?: boolean;
  statementTimeoutMs?: number;
}) => Promise<void>;

export type OfficialSeedRunner = (options: {
  profile: ResetSeedProfile;
  connectionString: string;
  supabaseUrl: string;
  supabaseAuthAdminKey: string;
  email: string | undefined;
  password: string | undefined;
  requestTimeoutMs?: number;
}) => Promise<{ email: string; userId: string }>;

export type LiveResetStackAdapterOptions = {
  workGate: WorkGate;
  pauseReconciler: () => Promise<void>;
  resumeReconciler: () => void;
  closeAppDatabase: () => Promise<void>;
  applyOfficialMigrations: OfficialMigrationRunner;
  applyOfficialSeed: OfficialSeedRunner;
  migrationsFolder: string;
  drainTimeoutMs?: number;
  phaseTimeoutMs?: number;
  probeTimeoutMs?: number;
};

export function createLiveResetStackAdapter(
  options: LiveResetStackAdapterOptions,
): ResetStackAdapter {
  const drainTimeoutMs = options.drainTimeoutMs ?? DEFAULT_DRAIN_TIMEOUT_MS;
  const phaseTimeoutMs = options.phaseTimeoutMs ?? DEFAULT_PHASE_TIMEOUT_MS;
  const probeTimeoutMs = options.probeTimeoutMs ?? DEFAULT_HEALTH_PROBE_TIMEOUT_MS;

  return {
    acquireExclusiveLock: acquireLiveResetExclusiveLock,
    readControlState: readLiveResetControlState,
    beginResetState: beginLiveResetState,
    advancePhase: advanceLiveResetPhase,
    completeResetState: completeLiveResetState,

    async quiesceApplication(): Promise<void> {
      options.workGate.beginMaintenance();

      const drained = await options.workGate.waitForDrain(drainTimeoutMs);

      if (!drained) {
        throw new Error("Active application permits did not drain before timeout.");
      }

      await options.pauseReconciler();
      await options.closeAppDatabase();
    },

    async resetDatabase(config: ResetRuntimeEnvironment): Promise<void> {
      if (!config.databaseMigrationUrl) {
        throw new Error("DATABASE_MIGRATION_URL is required for database reset.");
      }

      await options.applyOfficialMigrations({
        connectionString: config.databaseMigrationUrl,
        migrationsFolder: options.migrationsFolder,
        resetSchema: true,
        statementTimeoutMs: phaseTimeoutMs,
      });
    },

    resetAuth(config: ResetRuntimeEnvironment): Promise<void> {
      return clearTestAuthAccounts(config, phaseTimeoutMs);
    },

    resetStorage(config: ResetRuntimeEnvironment): Promise<void> {
      return emptyTestStorageBucket(config, phaseTimeoutMs, probeTimeoutMs);
    },

    async seedStack(config: ResetRuntimeEnvironment, seed: ResetSeedProfile): Promise<void> {
      if (!config.databaseMigrationUrl || !config.supabaseUrl || !config.supabaseAuthAdminKey) {
        throw new Error("Reset seed configuration is incomplete.");
      }

      const email = seed === "dev" ? config.devSeedAdminEmail : config.qaSeedAdminEmail;
      const password = seed === "dev" ? config.devSeedAdminPassword : config.qaSeedAdminPassword;

      await options.applyOfficialSeed({
        profile: seed,
        connectionString: config.databaseMigrationUrl,
        supabaseUrl: config.supabaseUrl,
        supabaseAuthAdminKey: config.supabaseAuthAdminKey,
        email,
        password,
        requestTimeoutMs: phaseTimeoutMs,
      });
    },

    verifyStack(config: ResetRuntimeEnvironment, seed: ResetSeedProfile): Promise<void> {
      return verifyResetStackReadiness(config, seed, probeTimeoutMs);
    },

    async resumeApplication(): Promise<void> {
      options.workGate.endMaintenance();
      options.resumeReconciler();
    },
  };
}
