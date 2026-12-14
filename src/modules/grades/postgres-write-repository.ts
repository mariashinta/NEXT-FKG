import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { ClassesRepositoryError, PostgresClassesRepository } from "@/modules/classes/server";
import type { DatabaseTransaction } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { kelas, kelasMahasiswa, nilai, nilaiStatus } from "@/server/db/schema";
import { z } from "zod";
import { GradesRepositoryError } from "./repository";
import { PostgresGradeSheetRepository } from "./postgres-read-repository";
import type {
  GradeStatusInput,
  GradesRepository,
  PreparedGradeEdits,
  SavedGradeCount,
  SavedGradeStatus,
} from "./types";
import type { UUID } from "@/modules/master-data";

const databaseErrorEnvelopeSchema = z
  .object({ code: z.string().optional(), cause: z.unknown().optional() })
  .passthrough();

function sqlState(cause: unknown): string | null {
  const envelope = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!envelope.success) return null;

  if (envelope.data.code) return envelope.data.code;

  return sqlState(envelope.data.cause);
}

function repositoryError(cause: unknown): GradesRepositoryError {
  if (cause instanceof GradesRepositoryError) return cause;

  if (cause instanceof ClassesRepositoryError && cause.code === "NOT_FOUND") {
    return new GradesRepositoryError("NOT_FOUND");
  }

  if (["23505", "40001", "40P01"].includes(sqlState(cause) ?? "")) {
    return new GradesRepositoryError("GRADE_SHEET_CONFLICT");
  }

  return new GradesRepositoryError("INTERNAL_ERROR");
}

async function writeGradeEdits(
  transaction: DatabaseTransaction,
  actorId: UUID,
  classId: UUID,
  input: PreparedGradeEdits,
): Promise<SavedGradeCount> {
  const classes = new PostgresClassesRepository();
  const roster = await classes.lockRosterForGradeWrite(actorId, classId, transaction);
  const activeStudentIds = new Set(roster.studentIds);

  if (
    roster.rosterVersion !== input.rosterVersion ||
    input.edits.some((edit) => !activeStudentIds.has(edit.studentId))
  ) {
    throw new GradesRepositoryError("GRADE_SHEET_CONFLICT");
  }

  const currentRows = await transaction
    .select({ studentId: nilai.mahasiswaId, revision: nilai.revision })
    .from(nilai)
    .where(
      and(
        eq(nilai.kelasId, classId),
        inArray(
          nilai.mahasiswaId,
          input.edits.map((edit) => edit.studentId),
        ),
      ),
    );

  const currentRevisions = new Map(currentRows.map((row) => [row.studentId, row.revision]));

  if (
    input.edits.some((edit) => (currentRevisions.get(edit.studentId) ?? null) !== edit.revision)
  ) {
    throw new GradesRepositoryError("GRADE_SHEET_CONFLICT");
  }

  for (const edit of input.edits) {
    const values = {
      metodeInput: edit.grade.method,
      nilaiAngka: edit.grade.numericGrade === null ? null : String(edit.grade.numericGrade),
      nilaiHuruf: edit.grade.letterGrade,
      revision: edit.grade.revision,
    };

    if (edit.revision === null) {
      const [inserted] = await transaction
        .insert(nilai)
        .values({
          kelasId: classId,
          mahasiswaId: edit.studentId,
          ...values,
          inputBy: actorId,
        })
        .onConflictDoNothing()
        .returning({ studentId: nilai.mahasiswaId });

      if (!inserted) throw new GradesRepositoryError("GRADE_SHEET_CONFLICT");

      continue;
    }

    const [updated] = await transaction
      .update(nilai)
      .set({ ...values, inputBy: actorId })
      .where(
        and(
          eq(nilai.kelasId, classId),
          eq(nilai.mahasiswaId, edit.studentId),
          eq(nilai.revision, edit.revision),
        ),
      )
      .returning({ studentId: nilai.mahasiswaId });

    if (!updated) throw new GradesRepositoryError("GRADE_SHEET_CONFLICT");
  }

  return { savedCount: input.edits.length };
}

export class PostgresGradesRepository
  extends PostgresGradeSheetRepository
  implements GradesRepository
{
  async saveGradeStatus(
    actorId: UUID,
    classId: UUID,
    input: GradeStatusInput,
  ): Promise<SavedGradeStatus> {
    try {
      return await withIdentityRlsContext(actorId, async (transaction) => {
        const [classRecord] = await transaction
          .select({ id: kelas.id })
          .from(kelas)
          .where(eq(kelas.id, classId));

        if (!classRecord) throw new GradesRepositoryError("NOT_FOUND");

        const [membership] = await transaction
          .select({ active: kelasMahasiswa.isActive })
          .from(kelasMahasiswa)
          .where(
            and(
              eq(kelasMahasiswa.kelasId, classId),
              eq(kelasMahasiswa.mahasiswaId, input.studentId),
            ),
          )
          .for("update");

        if (!membership || !membership.active) {
          throw new GradesRepositoryError("INVALID_STUDENT");
        }

        const [saved] = await transaction
          .insert(nilaiStatus)
          .values({
            kelasId: classId,
            mahasiswaId: input.studentId,
            status: input.status,
            updatedBy: actorId,
          })
          .onConflictDoUpdate({
            target: [nilaiStatus.kelasId, nilaiStatus.mahasiswaId],
            set: { status: input.status, updatedBy: actorId, updatedAt: new Date() },
          })
          .returning({ studentId: nilaiStatus.mahasiswaId, status: nilaiStatus.status });

        if (!saved) throw new GradesRepositoryError("INTERNAL_ERROR");

        return { studentId: saved.studentId, statusNilai: saved.status };
      });
    } catch (cause) {
      throw repositoryError(cause);
    }
  }

  async saveGradeEdits(
    actorId: UUID,
    classId: UUID,
    input: PreparedGradeEdits,
  ): Promise<SavedGradeCount> {
    try {
      return await withIdentityRlsContext(actorId, (transaction) =>
        writeGradeEdits(transaction, actorId, classId, input),
      );
    } catch (cause) {
      throw repositoryError(cause);
    }
  }
}
