import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import type { UUID } from "@/modules/master-data";
import { z } from "zod";
import { convertNumericGrade } from "./grade-conversion";
import {
  gradeEditsSchema,
  gradeSheetSchema,
  gradeStatusInputSchema,
  savedGradeCountSchema,
  savedGradeStatusSchema,
} from "./schemas";
import { GradesRepositoryError } from "./repository";
import type {
  GradeEdit,
  GradeEdits,
  GradeSheetRepository,
  GradeSheet,
  GradeStatusInput,
  GradesRepository,
  GradesService,
  PreparedGradeEdits,
  SavedGradeCount,
  SavedGradeStatus,
  StoredGrade,
} from "./types";

const gradeSheetInputSchema = z.object({
  classId: z.uuid({ error: "Identitas kelas tidak sah." }).transform((id) => id.toLowerCase()),
});

const repositoryErrorMessages: Record<GradesRepositoryError["code"], string> = {
  NOT_FOUND: "Kelas tidak ditemukan.",
  GRADE_SHEET_CONFLICT: "Lembar nilai berubah. Muat ulang dan tinjau perubahan.",
  INVALID_STUDENT: "Mahasiswa bukan peserta aktif kelas ini.",
  INTERNAL_ERROR: "Nilai belum dapat diproses. Coba lagi.",
};

function invalidInput<T>(error: z.ZodError, message = "Identitas kelas tidak sah."): Result<T> {
  return {
    ok: false,
    error: {
      code: "VALIDATION_ERROR",
      message,
      issues: error.issues.map((issue) => ({
        field: issue.path.map(String).join(".") || "input",
        message: "Periksa kembali nilai yang diisi.",
      })),
    },
  };
}

function prepareGrade(edit: GradeEdit): StoredGrade {
  const revision = edit.revision === null ? 1 : edit.revision + 1;

  if (edit.method === "huruf") {
    return { method: "huruf", numericGrade: null, letterGrade: edit.letterGrade, revision };
  }

  const letterGrade = convertNumericGrade(edit.numericGrade);

  if (letterGrade === null) throw new GradesRepositoryError("INTERNAL_ERROR");

  return { method: "angka", numericGrade: edit.numericGrade, letterGrade, revision };
}

function prepareGradeEdits(input: GradeEdits): PreparedGradeEdits {
  return {
    rosterVersion: input.rosterVersion,
    edits: input.edits.map((edit) => ({
      studentId: edit.studentId,
      revision: edit.revision,
      grade: prepareGrade(edit),
    })),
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
      actor: Administrator,
      classId: UUID,
      input: GradeEdits,
    ): Promise<Result<SavedGradeCount>> {
      const parsedClassId = gradeSheetInputSchema.safeParse({ classId });

      if (!parsedClassId.success) {
        return invalidInput<SavedGradeCount>(parsedClassId.error);
      }

      const parsedEdits = gradeEditsSchema.safeParse(input);

      if (!parsedEdits.success) {
        return invalidInput<SavedGradeCount>(
          parsedEdits.error,
          "Periksa kembali nilai yang diisi.",
        );
      }

      try {
        const saved = await repository.saveGradeEdits(
          actor.id,
          parsedClassId.data.classId,
          prepareGradeEdits(parsedEdits.data),
        );

        return success(savedGradeCountSchema.parse(saved));
      } catch (error) {
        const code = error instanceof GradesRepositoryError ? error.code : "INTERNAL_ERROR";

        return failure(code, repositoryErrorMessages[code]);
      }
    },
    async saveGradeStatus(
      actor: Administrator,
      classId: UUID,
      input: GradeStatusInput,
    ): Promise<Result<SavedGradeStatus>> {
      const parsedClassId = gradeSheetInputSchema.safeParse({ classId });

      if (!parsedClassId.success) {
        return invalidInput<SavedGradeStatus>(parsedClassId.error);
      }

      const parsedInput = gradeStatusInputSchema.safeParse(input);

      if (!parsedInput.success) {
        return invalidInput<SavedGradeStatus>(parsedInput.error, "Status nilai tidak sah.");
      }

      try {
        const saved = await repository.saveGradeStatus(
          actor.id,
          parsedClassId.data.classId,
          parsedInput.data,
        );

        return success(savedGradeStatusSchema.parse(saved));
      } catch (error) {
        const code = error instanceof GradesRepositoryError ? error.code : "INTERNAL_ERROR";

        return failure(code, repositoryErrorMessages[code]);
      }
    },
  };
}
