import { operationalSummarySchema } from "./schemas";
import type { OperationalSummary } from "./types";

export const operationalSummaryMock: OperationalSummary = operationalSummarySchema.parse({
  programCount: 3,
  activeClassCount: 0,
  activeStudentCount: 14,
  updatedAt: "2026-11-22T02:00:00.000Z",
  classes: { ok: true, data: [] },
  archive: {
    ok: true,
    data: {
      classCount: 0,
      dhkUploaded: 0,
      dhunUploaded: 0,
      completeClassCount: 0,
    },
  },
});
