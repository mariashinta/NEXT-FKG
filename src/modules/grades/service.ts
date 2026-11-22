import type { Administrator } from "@/modules/identity";
import { success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import type { UUID } from "@/modules/master-data";
import type {
  GradeEdits,
  GradeSheet,
  GradesRepository,
  GradesService,
  SavedGradeCount,
} from "./types";

export function createGradesService(repository: GradesRepository): GradesService {
  return {
    async getGradeSheet(_actor: Administrator, classId: UUID): Promise<Result<GradeSheet>> {
      return success(repository.getGradeSheet(classId));
    },
    async saveGradeEdits(
      _actor: Administrator,
      classId: UUID,
      input: GradeEdits,
    ): Promise<Result<SavedGradeCount>> {
      return success(repository.saveGradeEdits(classId, input));
    },
  };
}
