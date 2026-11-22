import { operationalSummaryMock } from "./mocks";
import { operationalSummarySchema } from "./schemas";
import type { DashboardRepository, OperationalSummary } from "./types";

export class MemoryDashboardRepository implements DashboardRepository {
  getOperationalSummary(): OperationalSummary {
    return operationalSummarySchema.parse(operationalSummaryMock);
  }
}
