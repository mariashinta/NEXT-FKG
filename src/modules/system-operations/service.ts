import { createHealthHandler } from "./health";
import type { HealthProbes, SystemOperationsService } from "./types";

export function createSystemOperationsService(probes: HealthProbes): SystemOperationsService {
  return {
    getHealth: createHealthHandler(probes),
  };
}
