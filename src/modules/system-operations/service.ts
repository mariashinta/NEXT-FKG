import { createHealthHandler, probeDependencies } from "./health";
import type { HealthProbeOptions, HealthProbes, SystemOperationsService } from "./types";

export function createSystemOperationsService(
  probes: HealthProbes,
  defaultOptions?: HealthProbeOptions,
): SystemOperationsService {
  return {
    probeDependencies: (options) => probeDependencies(probes, options ?? defaultOptions),
    getHealth: createHealthHandler(probes, defaultOptions),
  };
}
