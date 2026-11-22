import { operationalSummarySchema } from "./schemas";
import type { OperationalSummary } from "./types";

export const operationalSummaryMock: OperationalSummary = operationalSummarySchema.parse({
  programCount: 3,
  activeClassCount: 0,
  activeStudentCount: 14,
  archive: {
    classCount: 0,
    dhkUploaded: 0,
    dhunUploaded: 0,
    completeClassCount: 0,
  },
});
