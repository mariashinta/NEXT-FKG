import type {
  ResetActivePhase,
  ResetControlStateReadResult,
  ResetControlStateRecord,
  ResetExclusiveLockResult,
  ResetPhaseTransitionResult,
  ResetRuntimeEnvironment,
  ResetSeedProfile,
  ResetStackAdapter,
} from "./reset-types";
import type { WorkGate } from "./work-gate";

const expectedNextPhase: Record<ResetActivePhase, ResetActivePhase | null> = {
  quiescing: "database",
  database: "auth",
  auth: "storage",
  storage: "seeding",
  seeding: "verification",
  verification: null,
};

export type MemoryResetAdapterOptions = {
  stackId?: string;
  initialState?: Partial<ResetControlStateRecord>;
  workGate?: WorkGate;
  drainTimeoutMs?: number;
  failAtPhase?: ResetActivePhase | null;
  onPhaseRun?: (phase: ResetActivePhase, seed?: ResetSeedProfile) => Promise<void> | void;
  lockHeld?: boolean;
};

function buildInitialControlState(options: MemoryResetAdapterOptions): ResetControlStateRecord {
  const initial = options.initialState;

  return {
    stackId: options.stackId ?? "next-fkg-test-local",
    maintenance: initial?.maintenance ?? false,
    seedProfile: initial?.seedProfile ?? null,
    phase: initial?.phase ?? "idle",
  };
}

export class MemoryResetStackAdapter implements ResetStackAdapter {
  state: ResetControlStateRecord;
  readonly executedPhases: ResetActivePhase[] = [];
  databaseDirty = true;
  authUsers = new Set<string>(["qa-admin", "stale-user"]);
  bucketObjects = new Set<string>(["archive/class-1/stale.pdf"]);
  seededProfiles: ResetSeedProfile[] = [];
  lockActive = false;
  failAtPhase: ResetActivePhase | null;
  private readonly workGate?: WorkGate;
  private readonly drainTimeoutMs: number;
  private readonly onPhaseRun?: (
    phase: ResetActivePhase,
    seed?: ResetSeedProfile,
  ) => Promise<void> | void;

  constructor(options: MemoryResetAdapterOptions = {}) {
    this.state = buildInitialControlState(options);
    this.lockActive = options.lockHeld ?? false;
    this.failAtPhase = options.failAtPhase ?? null;
    this.workGate = options.workGate;
    this.drainTimeoutMs = options.drainTimeoutMs ?? 2_000;
    this.onPhaseRun = options.onPhaseRun;
  }

  async acquireExclusiveLock(_config: ResetRuntimeEnvironment): Promise<ResetExclusiveLockResult> {
    if (this.lockActive) {
      return { status: "conflict" };
    }

    this.lockActive = true;

    return {
      status: "acquired",
      release: async () => {
        this.lockActive = false;
      },
    };
  }

  async readControlState(_config: ResetRuntimeEnvironment): Promise<ResetControlStateReadResult> {
    return { status: "ok", state: { ...this.state } };
  }

  async beginResetState(
    config: ResetRuntimeEnvironment,
    seed: ResetSeedProfile,
  ): Promise<ResetPhaseTransitionResult> {
    if (config.resetStackId !== this.state.stackId || this.state.phase !== "idle") {
      return { status: "conflict" };
    }

    if (
      this.state.maintenance &&
      this.state.seedProfile !== null &&
      this.state.seedProfile !== seed
    ) {
      return { status: "conflict" };
    }

    this.state = {
      ...this.state,
      maintenance: true,
      seedProfile: seed,
      phase: "quiescing",
    };

    return { status: "ok" };
  }

  async advancePhase(
    config: ResetRuntimeEnvironment,
    seed: ResetSeedProfile,
    fromPhase: ResetActivePhase,
    toPhase: ResetActivePhase,
  ): Promise<ResetPhaseTransitionResult> {
    if (
      config.resetStackId !== this.state.stackId ||
      !this.state.maintenance ||
      this.state.seedProfile !== seed ||
      this.state.phase !== fromPhase ||
      expectedNextPhase[fromPhase] !== toPhase
    ) {
      return { status: "conflict" };
    }

    this.state = { ...this.state, phase: toPhase };

    return { status: "ok" };
  }

  async completeResetState(
    config: ResetRuntimeEnvironment,
    seed: ResetSeedProfile,
  ): Promise<ResetPhaseTransitionResult> {
    if (
      config.resetStackId !== this.state.stackId ||
      !this.state.maintenance ||
      this.state.seedProfile !== seed ||
      this.state.phase !== "verification"
    ) {
      return { status: "conflict" };
    }

    this.state = {
      ...this.state,
      maintenance: false,
      seedProfile: null,
      phase: "idle",
    };

    return { status: "ok" };
  }

  private async runPhaseStep(phase: ResetActivePhase, seed?: ResetSeedProfile): Promise<void> {
    this.executedPhases.push(phase);

    if (this.onPhaseRun) {
      await this.onPhaseRun(phase, seed);
    }

    if (this.failAtPhase === phase) {
      throw new Error(`Simulated failure in ${phase}`);
    }
  }

  async quiesceApplication(_config: ResetRuntimeEnvironment): Promise<void> {
    this.workGate?.beginMaintenance();

    if (this.state.phase === "quiescing") {
      await this.runPhaseStep("quiescing");
    }

    if (this.workGate) {
      const drained = await this.workGate.waitForDrain(this.drainTimeoutMs);

      if (!drained) {
        throw new Error("Application permits did not drain in time.");
      }
    }
  }

  async resetDatabase(_config: ResetRuntimeEnvironment): Promise<void> {
    await this.runPhaseStep("database");
    this.databaseDirty = false;
  }

  async resetAuth(_config: ResetRuntimeEnvironment): Promise<void> {
    await this.runPhaseStep("auth");
    this.authUsers.clear();
  }

  async resetStorage(_config: ResetRuntimeEnvironment): Promise<void> {
    await this.runPhaseStep("storage");
    this.bucketObjects.clear();
  }

  async seedStack(_config: ResetRuntimeEnvironment, seed: ResetSeedProfile): Promise<void> {
    await this.runPhaseStep("seeding", seed);
    this.authUsers.add(`${seed}-admin`);
    this.seededProfiles.push(seed);
  }

  async verifyStack(_config: ResetRuntimeEnvironment, seed: ResetSeedProfile): Promise<void> {
    await this.runPhaseStep("verification", seed);

    if (this.databaseDirty || this.bucketObjects.size > 0 || !this.authUsers.has(`${seed}-admin`)) {
      throw new Error("Post-reset verification invariant failed.");
    }
  }

  async resumeApplication(_config: ResetRuntimeEnvironment): Promise<void> {
    this.workGate?.endMaintenance();
  }
}
