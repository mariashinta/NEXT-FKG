import type { DependencyName, HealthProbes } from "./types";

export type { DependencyName };

export type MemoryHealthOptions = {
  failingDependencies?: readonly DependencyName[];
  maintenance?: boolean;
  maintenanceFailure?: boolean;
};

function isDependencyName(
  value: DependencyName | MemoryHealthOptions | null,
): value is DependencyName {
  return value === "postgres" || value === "supabaseAuth" || value === "seaweedfs";
}

export class MemoryHealthRepository implements HealthProbes {
  private readonly failingDependencies: ReadonlySet<DependencyName>;
  private maintenanceActive: boolean;
  private readonly maintenanceFailure: boolean;

  constructor(failingOrOptions: DependencyName | MemoryHealthOptions | null = null) {
    if (isDependencyName(failingOrOptions)) {
      this.failingDependencies = new Set([failingOrOptions]);
      this.maintenanceActive = false;
      this.maintenanceFailure = false;
    } else if (failingOrOptions) {
      this.failingDependencies = new Set(failingOrOptions.failingDependencies ?? []);
      this.maintenanceActive = failingOrOptions.maintenance ?? false;
      this.maintenanceFailure = failingOrOptions.maintenanceFailure ?? false;
    } else {
      this.failingDependencies = new Set();
      this.maintenanceActive = false;
      this.maintenanceFailure = false;
    }
  }

  setMaintenance(active: boolean): void {
    this.maintenanceActive = active;
  }

  async postgres(): Promise<void> {
    this.verify("postgres");
  }

  async supabaseAuth(): Promise<void> {
    this.verify("supabaseAuth");
  }

  async seaweedfs(): Promise<void> {
    this.verify("seaweedfs");
  }

  async isMaintenance(): Promise<boolean> {
    if (this.maintenanceFailure) {
      throw new Error("Synthetic reset control failure.");
    }

    return this.maintenanceActive;
  }

  private verify(dependency: DependencyName): void {
    if (this.failingDependencies.has(dependency)) {
      throw new Error("Synthetic health probe failure.");
    }
  }
}
