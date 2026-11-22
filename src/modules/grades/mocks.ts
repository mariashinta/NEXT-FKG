import { gradeSheetSchema, savedGradeCountSchema } from "./schemas";
import type { GradeSheet, SavedGradeCount } from "./types";

export function mockGradeSheet(classId: string): GradeSheet {
  return gradeSheetSchema.parse({ classId, rosterVersion: 0, rows: [] });
}

export function mockSavedCount(savedCount: number): SavedGradeCount {
  return savedGradeCountSchema.parse({ savedCount });
}
