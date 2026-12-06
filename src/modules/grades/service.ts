import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import type { UUID } from "@/modules/master-data";
import { z } from "zod";
import { gradeSheetSchema } from "./schemas";
import { GradesRepositoryError } from "./repository";
import type {
  GradeSheetRepository,
  GradeEdits,
  GradeSheet,
  GradesRepository,
  GradesService,
  SavedGradeCount,
} from "./types";

const gradeSheetInputSchema = z.object({
  classId: z.uuid({ error: "Identitas kelas tidak sah." }).transform((id) => id.toLowerCase()),
});

const repositoryErrorMessages: Record<GradesRepositoryError["code"], string> = {
  NOT_FOUND: "Kelas tidak ditemukan.",
  INTERNAL_ERROR: "Lembar nilai belum dapat dimuat. Coba lagi.",
};

function invalidInput(error: z.ZodError): Result<GradeSheet> {
  return {
    ok: false,
    error: {
      code: "VALIDATION_ERROR",
      message: "Identitas kelas tidak sah.",
      issues: error.issues.map((issue) => ({
        field: issue.path.map(String).join(".") || "input",
        message: issue.message,
      })),
    },
  };
}

export function createGradeSheetService(
  repository: GradeSheetRepository,
): Pick<GradesService, "getGradeSheet"> {
  return {
    async getGradeSheet(actor: Administrator, classId: UUID): Promise<Result<GradeSheet>> {
      const parsed = gradeSheetInputSchema.safeParse({ classId });

      if (!parsed.success) return invalidInput(parsed.error);

      try {
        const sheet = await repository.getGradeSheet(actor.id, parsed.data.classId);

        return success(gradeSheetSchema.parse(sheet));
      } catch (error) {
        const code = error instanceof GradesRepositoryError ? error.code : "INTERNAL_ERROR";

        return failure(code, repositoryErrorMessages[code]);
      }
    },
  };
}

export function createGradesService(repository: GradesRepository): GradesService {
  const gradeSheetService = createGradeSheetService(repository);

  return {
    ...gradeSheetService,
    async saveGradeEdits(
      _actor: Administrator,
      classId: UUID,
      input: GradeEdits,
    ): Promise<Result<SavedGradeCount>> {
      return success(repository.saveGradeEdits(classId, input));
    },
  };
}
