import "server-only";
import { z } from "zod";
import { ClassesRepositoryError, PostgresClassesRepository } from "@/modules/classes/server";
import { GradesRepositoryError, PostgresGradeSheetRepository } from "@/modules/grades/server";
import type { Administrator } from "@/modules/identity";
import type { UUID } from "@/modules/master-data";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { LiveOperationalDocumentsRepository } from "./document-renderer";
import type { GradedDocumentSnapshot, GradedDocumentSnapshotReader } from "./types";

const classIdSchema = z.uuid().transform((id) => id.toLowerCase());

export class PostgresOperationalDocumentsRepository
  extends LiveOperationalDocumentsRepository
  implements GradedDocumentSnapshotReader
{
  private readonly classes = new PostgresClassesRepository();
  private readonly grades = new PostgresGradeSheetRepository();

  async getGradedDocumentSnapshot(
    actor: Administrator,
    classId: UUID,
  ): Promise<Result<GradedDocumentSnapshot>> {
    const parsedId = classIdSchema.safeParse(classId);

    if (!parsedId.success) {
      return failure("VALIDATION_ERROR", "Identitas kelas tidak sah.");
    }

    try {
      const snapshot = await withIdentityRlsContext(
        actor.id,
        async (transaction) => {
          const context = await this.classes.getClassContextInTransaction(
            actor.id,
            parsedId.data,
            transaction,
          );

          const gradeSheet = await this.grades.getGradeSheetInTransaction(
            actor.id,
            parsedId.data,
            transaction,
          );

          return { context, gradeSheet };
        },
        { isolationLevel: "repeatable read", accessMode: "read only" },
      );

      return success(snapshot);
    } catch (error) {
      if (
        (error instanceof ClassesRepositoryError && error.code === "NOT_FOUND") ||
        (error instanceof GradesRepositoryError && error.code === "NOT_FOUND")
      ) {
        return failure("NOT_FOUND", "Kelas tidak ditemukan.");
      }

      return failure("INTERNAL_ERROR", "Data kelas belum dapat dibaca. Coba lagi.");
    }
  }
}
