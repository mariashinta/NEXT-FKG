import { describe, expect, it } from "vitest";
import { MemoryClassesRepository, classRecordMock, createClassesService } from "@/modules/classes";
import { MemoryGradesRepository, createGradesService } from "@/modules/grades";
import type { Administrator } from "@/modules/identity";
import {
  MemoryOperationalDocumentsRepository,
  createOperationalDocumentsService,
} from "@/modules/operational-documents";
import { success } from "@/modules/shared";
import { createOperationalDocumentActionHandlers } from "./operational-documents-handler";

const classId = classRecordMock.id;
const firstStudentId = "50000000-0000-4000-8000-000000000001";
const secondStudentId = "50000000-0000-4000-8000-000000000002";

const admin: Administrator = {
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
};

function createHarness() {
  const classes = createClassesService(
    new MemoryClassesRepository({
      classes: [classRecordMock],
      students: [
        { id: firstStudentId, nim: "042111001", name: "Sarah Amanda" },
        { id: secondStudentId, nim: "042111002", name: "Budi Santoso" },
      ],
      rosterMemberships: [
        { classId, studentId: firstStudentId, active: true },
        { classId, studentId: secondStudentId, active: true },
      ],
    }),
  );

  const grades = createGradesService(
    new MemoryGradesRepository({
      classes: [{ id: classId, rosterVersion: 1 }],
      roster: [
        {
          classId,
          active: true,
          student: { studentId: firstStudentId, nim: "042111001", name: "Sarah Amanda" },
        },
        {
          classId,
          active: true,
          student: { studentId: secondStudentId, nim: "042111002", name: "Budi Santoso" },
        },
      ],
    }),
  );

  const documentsService = createOperationalDocumentsService({
    repository: new MemoryOperationalDocumentsRepository(),
    classSnapshots: classes,
    gradedSnapshots: {
      async getGradedDocumentSnapshot(actor, requestedClassId) {
        const classSnapshot = await classes.getClassDocumentSnapshot(actor, requestedClassId);

        if (!classSnapshot.ok) return classSnapshot;

        const sheet = await grades.getGradeSheet(actor, requestedClassId);

        if (!sheet.ok) return sheet;

        return success({ context: classSnapshot.data.context, gradeSheet: sheet.data });
      },
    },
  });

  const handlers = createOperationalDocumentActionHandlers({
    requireAdministrator: async () => success(admin),
    documentsService,
  });

  return { grades, handlers };
}

describe("filled-grade-form action handler", () => {
  it("AC-OP-003.07 AC-OP-004.01 AC-OP-004.02 returns NO_SAVED_GRADES initially and loads fresh filled-grade-form snapshots after save", async () => {
    const harness = createHarness();

    const emptyResult = await harness.handlers.getDocumentModel({
      classId,
      kind: "filled-grade-form",
    });

    expect(emptyResult).toMatchObject({
      ok: false,
      error: { code: "NO_SAVED_GRADES" },
    });

    const saved = await harness.grades.saveGradeEdits(admin, classId, {
      rosterVersion: 1,
      edits: [
        { studentId: firstStudentId, revision: null, method: "angka", numericGrade: 0 },
        { studentId: secondStudentId, revision: null, method: "huruf", letterGrade: "B+" },
      ],
    });

    expect(saved).toMatchObject({ ok: true, data: { savedCount: 2 } });

    const refreshed = await harness.handlers.getDocumentModel({
      classId,
      kind: "filled-grade-form",
    });

    expect(refreshed).toMatchObject({
      ok: true,
      data: {
        kind: "filled-grade-form",
        students: [
          { studentId: firstStudentId, numericGrade: 0, letterGrade: "E" },
          { studentId: secondStudentId, numericGrade: null, letterGrade: "B+" },
        ],
      },
    });
  });
});
