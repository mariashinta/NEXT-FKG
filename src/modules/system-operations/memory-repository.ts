import type { HealthProbes } from "./types";

export type DependencyName = keyof HealthProbes;

export class MemoryHealthRepository implements HealthProbes {
  constructor(private readonly failingDependency: DependencyName | null = null) {}

  async postgres(): Promise<void> {
    this.verify("postgres");
  }

  async supabaseAuth(): Promise<void> {
    this.verify("supabaseAuth");
  }

  async seaweedfs(): Promise<void> {
    this.verify("seaweedfs");
  }

  private verify(dependency: DependencyName): void {
    if (dependency === this.failingDependency) {
      throw new Error("Synthetic health probe failure.");
    }
  }
}
