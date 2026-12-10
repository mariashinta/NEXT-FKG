export type ResetSeedProfile = "dev" | "qa";

export type ResetPhase =
  | "idle"
  | "quiescing"
  | "database"
  | "auth"
  | "storage"
  | "seeding"
  | "verification";

export type ResetActivePhase = Exclude<ResetPhase, "idle">;

export type ResetRuntimeEnvironment = {
  appEnv: "local" | "test" | "production";
  enableResetApi: boolean;
  appOrigin: string | undefined;
  appPort: string;
  databaseUrl: string | undefined;
  databaseMigrationUrl: string | undefined;
  resetControlDatabaseUrl: string | undefined;
  supabaseUrl: string | undefined;
  supabasePublishableKey: string | undefined;
  supabaseAuthAdminKey: string | undefined;
  devSeedAdminEmail?: string | undefined;
  devSeedAdminPassword?: string | undefined;
  qaSeedAdminEmail?: string | undefined;
  qaSeedAdminPassword?: string | undefined;
  s3Endpoint: string | undefined;
  s3Region: string | undefined;
  s3ForcePathStyle: "true" | "false";
  s3Bucket: string | undefined;
  s3AccessKeyId: string | undefined;
  s3SecretAccessKey: string | undefined;
  resetS3AccessKeyId: string | undefined;
  resetS3SecretAccessKey: string | undefined;
  resetApiToken: string | undefined;
  resetStackId: string | undefined;
};

export type ResetControlReadResult =
  | { status: "ok"; stackId: string; databaseName: string }
  | { status: "uninitialized" }
  | { status: "unavailable" };

export type ResetControlStateRecord = {
  stackId: string;
  maintenance: boolean;
  seedProfile: ResetSeedProfile | null;
  phase: ResetPhase;
};

export type ResetControlStateReadResult =
  | { status: "ok"; state: ResetControlStateRecord }
  | { status: "uninitialized" }
  | { status: "unavailable" };

export type ResetExclusiveLockResult =
  | { status: "acquired"; release: () => Promise<void> }
  | { status: "conflict" }
  | { status: "unavailable" };

export type ResetPhaseTransitionResult =
  | { status: "ok" }
  | { status: "conflict" }
  | { status: "unavailable" };

export type ResetTargetCheckResult =
  | { status: "ok" }
  | { status: "mismatch" }
  | { status: "unavailable" };

export type ResetTargetGateway = {
  readControlState(
    config: ResetRuntimeEnvironment,
    signal?: AbortSignal,
  ): Promise<ResetControlReadResult>;
  verifyDatabaseTargets(
    config: ResetRuntimeEnvironment,
    signal?: AbortSignal,
  ): Promise<ResetTargetCheckResult>;
  verifyAuthTarget(
    config: ResetRuntimeEnvironment,
    signal?: AbortSignal,
  ): Promise<ResetTargetCheckResult>;
  verifyStorageTarget(
    config: ResetRuntimeEnvironment,
    signal?: AbortSignal,
  ): Promise<ResetTargetCheckResult>;
};

export type ResetStackAdapter = {
  acquireExclusiveLock(
    config: ResetRuntimeEnvironment,
    signal?: AbortSignal,
  ): Promise<ResetExclusiveLockResult>;
  readControlState(
    config: ResetRuntimeEnvironment,
    signal?: AbortSignal,
  ): Promise<ResetControlStateReadResult>;
  beginResetState(
    config: ResetRuntimeEnvironment,
    seed: ResetSeedProfile,
    signal?: AbortSignal,
  ): Promise<ResetPhaseTransitionResult>;
  advancePhase(
    config: ResetRuntimeEnvironment,
    seed: ResetSeedProfile,
    fromPhase: ResetActivePhase,
    toPhase: ResetActivePhase,
    signal?: AbortSignal,
  ): Promise<ResetPhaseTransitionResult>;
  completeResetState(
    config: ResetRuntimeEnvironment,
    seed: ResetSeedProfile,
    signal?: AbortSignal,
  ): Promise<ResetPhaseTransitionResult>;
  quiesceApplication(config: ResetRuntimeEnvironment): Promise<void>;
  resetDatabase(config: ResetRuntimeEnvironment): Promise<void>;
  resetAuth(config: ResetRuntimeEnvironment): Promise<void>;
  resetStorage(config: ResetRuntimeEnvironment): Promise<void>;
  seedStack(config: ResetRuntimeEnvironment, seed: ResetSeedProfile): Promise<void>;
  verifyStack(config: ResetRuntimeEnvironment, seed: ResetSeedProfile): Promise<void>;
  resumeApplication(config: ResetRuntimeEnvironment): Promise<void>;
};

export type ResetExecutionHandler = (
  seed: ResetSeedProfile,
  config: ResetRuntimeEnvironment,
) => Promise<Response>;

export type ResetHandlerDependencies = {
  readConfig: () => ResetRuntimeEnvironment;
  gateway: ResetTargetGateway;
  executeReset?: ResetExecutionHandler;
  probeTimeoutMs?: number;
};
