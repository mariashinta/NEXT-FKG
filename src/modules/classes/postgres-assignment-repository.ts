import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { asAdministrator } from "./postgres-repository-common";
import { ClassesRepositoryError } from "./repository";
import { readClassContextInTransaction } from "./postgres-read-repository";
import type { DatabaseTransaction } from "@/server/db/database";
import { dosen, kelas, kelasDosen } from "@/server/db/schema";
import type { ClassContext, UUID } from "./types";

async function lockClass(transaction: DatabaseTransaction, classId: UUID): Promise<void> {
  const [record] = await transaction
    .select({ id: kelas.id })
    .from(kelas)
    .where(eq(kelas.id, classId))
    .for("update");

  if (!record) throw new ClassesRepositoryError("NOT_FOUND");
}

async function lockActiveLecturer(
  transaction: DatabaseTransaction,
  lecturerId: UUID,
): Promise<void> {
  const [lecturer] = await transaction
    .select({ active: dosen.isActive })
    .from(dosen)
    .where(eq(dosen.id, lecturerId))
    .for("update");

  if (!lecturer) throw new ClassesRepositoryError("NOT_FOUND");

  if (!lecturer.active) throw new ClassesRepositoryError("INVALID_TRANSITION");
}

export function setPjmk(actorId: UUID, classId: UUID, lecturerId: UUID): Promise<ClassContext> {
  return asAdministrator(actorId, async (transaction) => {
    await lockClass(transaction, classId);
    await lockActiveLecturer(transaction, lecturerId);

    const [existing] = await transaction
      .select({ id: kelasDosen.id, lecturerId: kelasDosen.dosenId })
      .from(kelasDosen)
      .where(and(eq(kelasDosen.kelasId, classId), eq(kelasDosen.peran, "pjmk")))
      .for("update");

    if (existing && existing.lecturerId !== lecturerId) {
      await transaction
        .update(kelasDosen)
        .set({ dosenId: lecturerId, updatedAt: new Date() })
        .where(eq(kelasDosen.id, existing.id));
    } else if (!existing) {
      await transaction.insert(kelasDosen).values({
        kelasId: classId,
        dosenId: lecturerId,
        peran: "pjmk",
      });
    }

    return readClassContextInTransaction(transaction, classId);
  });
}

export function addLecturers(
  actorId: UUID,
  classId: UUID,
  lecturerIds: UUID[],
): Promise<ClassContext> {
  return asAdministrator(actorId, async (transaction) => {
    await lockClass(transaction, classId);

    const lecturers = await transaction
      .select({ id: dosen.id, active: dosen.isActive })
      .from(dosen)
      .where(inArray(dosen.id, lecturerIds))
      .for("update");

    if (lecturers.length !== lecturerIds.length) throw new ClassesRepositoryError("NOT_FOUND");

    if (lecturers.some(({ active }) => !active)) {
      throw new ClassesRepositoryError("INVALID_TRANSITION");
    }

    const existing = await transaction
      .select({ lecturerId: kelasDosen.dosenId })
      .from(kelasDosen)
      .where(
        and(
          eq(kelasDosen.kelasId, classId),
          eq(kelasDosen.peran, "pengampu"),
          inArray(kelasDosen.dosenId, lecturerIds),
        ),
      )
      .for("update");

    if (existing.length > 0) throw new ClassesRepositoryError("CONFLICT");

    await transaction.insert(kelasDosen).values(
      lecturerIds.map((lecturerId) => ({
        kelasId: classId,
        dosenId: lecturerId,
        peran: "pengampu" as const,
      })),
    );

    return readClassContextInTransaction(transaction, classId);
  });
}

export function removeAssignment(
  actorId: UUID,
  classId: UUID,
  assignmentId: UUID,
): Promise<ClassContext> {
  return asAdministrator(actorId, async (transaction) => {
    await lockClass(transaction, classId);

    const [assignment] = await transaction
      .select({ id: kelasDosen.id, role: kelasDosen.peran })
      .from(kelasDosen)
      .where(and(eq(kelasDosen.id, assignmentId), eq(kelasDosen.kelasId, classId)))
      .for("update");

    if (!assignment) throw new ClassesRepositoryError("NOT_FOUND");

    if (assignment.role !== "pengampu") {
      throw new ClassesRepositoryError("INVALID_TRANSITION", {
        field: "assignmentId",
        message: "Hapus hanya tersedia untuk Dosen Pengampu.",
      });
    }

    await transaction
      .delete(kelasDosen)
      .where(and(eq(kelasDosen.id, assignment.id), eq(kelasDosen.kelasId, classId)));

    return readClassContextInTransaction(transaction, classId);
  });
}
