import type { OperationalSummary } from "@/modules/dashboard";

export const dashboardSummaryFixture: OperationalSummary = {
  programCount: 3,
  activeClassCount: 4,
  activeStudentCount: 14,
  archive: {
    classCount: 4,
    dhkUploaded: 3,
    dhunUploaded: 2,
    completeClassCount: 2,
  },
};
