import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { classesDataService } from "@/server/classes";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { kelasDosen } from "@/server/db/schema";
import { createQaAdministratorId } from "./master-data-fixtures";
import {
  createClassesAssignmentFixture,
  removeClassesAssignmentFixture,
} from "./classes-assignments-fixtures";
import type { ClassesAssignmentFixture } from "./classes-assignments-fixtures";

let administrator: Administrator | null = null;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

function lecturerId(fixture: ClassesAssignmentFixture, index: number): string {
  const lecturer = fixture.lecturers[index];

  if (!lecturer) throw new Error("Lecturer fixture must exist.");

  return lecturer.id;
}

async function createAssignedClass(fixture: ClassesAssignmentFixture): Promise<string> {
  const result = await classesDataService.createClass(requireAdministrator(), {
    semesterId: fixture.classInfo.activeSemesterId,
    programId: fixture.classInfo.programId,
    courseId: fixture.classInfo.courseId,
    cohortYear: 2026,
  });

  if (!result.ok) throw new Error("Class fixture must be created.");

  return result.data.id;
}

describe("class lecturer assignment error handling", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-KL-003.02 returns one conflict for concurrent duplicate assignments", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesAssignmentFixture(actor);
    const classIds: string[] = [];

    try {
      const classId = await createAssignedClass(fixture);
      classIds.push(classId);

      const results = await Promise.all([
        classesDataService.addLecturers(actor, classId, [lecturerId(fixture, 1)]),
        classesDataService.addLecturers(actor, classId, [lecturerId(fixture, 1)]),
      ]);

      const successes = results.filter((result) => result.ok);
      const conflicts = results.filter((result) => !result.ok && result.error.code === "CONFLICT");

      const rows = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction.select().from(kelasDosen).where(eq(kelasDosen.kelasId, classId)),
      );

      expect(successes).toHaveLength(1);
      expect(conflicts).toHaveLength(1);
      expect(conflicts[0]).toMatchObject({
        ok: false,
        error: {
          code: "CONFLICT",
          message: "Dosen sudah memiliki peran yang sama pada kelas ini.",
        },
      });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ dosenId: lecturerId(fixture, 1), peran: "pengampu" });
    } finally {
      await removeClassesAssignmentFixture(actor, fixture, classIds);
    }
  });

  it("returns contract errors for inactive, duplicate, and missing assignment targets", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesAssignmentFixture(actor);
    const classIds: string[] = [];

    try {
      const classId = await createAssignedClass(fixture);
      classIds.push(classId);

      const missing = await classesDataService.setPjmk(actor, classId, randomUUID());

      const inactive = await classesDataService.addLecturers(actor, classId, [
        lecturerId(fixture, 3),
      ]);

      const duplicateIds = await classesDataService.addLecturers(actor, classId, [
        lecturerId(fixture, 1),
        lecturerId(fixture, 1),
      ]);

      const assigned = await classesDataService.setPjmk(actor, classId, lecturerId(fixture, 0));

      if (!assigned.ok) throw new Error("PJMK assignment must be saved.");

      const pjmk = assigned.data.pjmk;

      if (!pjmk) throw new Error("PJMK context must be returned.");

      const removePjmk = await classesDataService.removeAssignment(
        actor,
        classId,
        pjmk.assignmentId,
      );

      const wrongClass = await classesDataService.removeAssignment(
        actor,
        randomUUID(),
        pjmk.assignmentId,
      );

      expect(missing).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
      expect(inactive).toMatchObject({
        ok: false,
        error: { code: "INVALID_TRANSITION", message: "Dosen nonaktif tidak dapat ditugaskan." },
      });
      expect(duplicateIds).toMatchObject({
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          issues: [expect.objectContaining({ field: "lecturerIds" })],
        },
      });
      expect(removePjmk).toMatchObject({ ok: false, error: { code: "INVALID_TRANSITION" } });

      if (removePjmk.ok) throw new Error("PJMK removal must be rejected.");

      expect(removePjmk.error.message).toBe("Hapus hanya tersedia untuk Dosen Pengampu.");
      expect(removePjmk.error.issues).toEqual([expect.objectContaining({ field: "assignmentId" })]);
      expect(wrongClass).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    } finally {
      await removeClassesAssignmentFixture(actor, fixture, classIds);
    }
  });
});
