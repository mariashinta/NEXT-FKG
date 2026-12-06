import { savedGradeCountSchema } from "./schemas";
import type { SavedGradeCount } from "./types";

export function mockSavedCount(savedCount: number): SavedGradeCount {
  return savedGradeCountSchema.parse({ savedCount });
}
