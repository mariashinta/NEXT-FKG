export type ResetSeedProfile = "dev" | "qa";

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

export type ResetExecutionHandler = (seed: ResetSeedProfile) => Promise<Response>;

export type ResetHandlerDependencies = {
  readConfig: () => ResetRuntimeEnvironment;
  gateway: ResetTargetGateway;
  executeReset?: ResetExecutionHandler;
  probeTimeoutMs?: number;
};
