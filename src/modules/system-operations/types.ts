export type DependencyStatus = "ok" | "unavailable";

export type DependencyName = "postgres" | "supabaseAuth" | "seaweedfs";

export type HealthDependencies = {
  postgres: DependencyStatus;
  supabaseAuth: DependencyStatus;
  seaweedfs: DependencyStatus;
};

export type HealthResponse = {
  status: "ok" | "unavailable";
  dependencies: HealthDependencies;
  reason?: "maintenance";
};

export type HealthProbeOptions = {
  probeTimeoutMs?: number;
};

export type HealthProbes = {
  postgres(signal?: AbortSignal): Promise<void>;
  supabaseAuth(signal?: AbortSignal): Promise<void>;
  seaweedfs(signal?: AbortSignal): Promise<void>;
  isMaintenance?(signal?: AbortSignal): Promise<boolean>;
};

export type DependencyReadiness = {
  ready: boolean;
  httpStatus: 200 | 503;
  body: HealthResponse;
};

export type SystemOperationsService = {
  probeDependencies(options?: HealthProbeOptions): Promise<DependencyReadiness>;
  getHealth(request: Request): Promise<Response>;
};
