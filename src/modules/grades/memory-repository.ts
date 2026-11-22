import { mockGradeSheet, mockSavedCount } from "./mocks";
import type { GradeEdits, GradeSheet, GradesRepository, SavedGradeCount } from "./types";
import type { UUID } from "@/modules/master-data";

export class MemoryGradesRepository implements GradesRepository {
  getGradeSheet(classId: UUID): GradeSheet {
    return mockGradeSheet(classId);
  }

  saveGradeEdits(_classId: UUID, input: GradeEdits): SavedGradeCount {
    return mockSavedCount(input.edits.length);
  }
}
