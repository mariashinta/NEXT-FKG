export type DependencyStatus = "ok" | "unavailable";

export type HealthResponse = {
  status: "ok" | "unavailable";
  dependencies: {
    postgres: DependencyStatus;
    supabaseAuth: DependencyStatus;
    seaweedfs: DependencyStatus;
  };
  reason?: "maintenance";
};

export type HealthProbes = {
  postgres(): Promise<void>;
  supabaseAuth(): Promise<void>;
  seaweedfs(): Promise<void>;
};

export type SystemOperationsService = {
  getHealth(request: Request): Promise<Response>;
};
