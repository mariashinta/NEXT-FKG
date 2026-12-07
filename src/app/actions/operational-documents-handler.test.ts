import { describe, expect, it } from "vitest";
import { MemoryClassesRepository, classRecordMock, createClassesService } from "@/modules/classes";
import { MemoryGradesRepository, createGradesService } from "@/modules/grades";
import type { Administrator } from "@/modules/identity";
import {
  MemoryOperationalDocumentsRepository,
  createOperationalDocumentsService,
} from "@/modules/operational-documents";
import { failure, success, type Result } from "@/modules/shared";
import { createOperationalDocumentActionHandlers } from "./operational-documents-handler";

const classId = classRecordMock.id;
const firstStudentId = "50000000-0000-4000-8000-000000000001";
const secondStudentId = "50000000-0000-4000-8000-000000000002";
const pjmkId = "40000000-0000-4000-8000-000000000001";

const admin: Administrator = {
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
};

function createTestHarness(identity: Result<Administrator> = success(admin)) {
  let modelCalls = 0;

  const classes = createClassesService(
    new MemoryClassesRepository({
      classes: [classRecordMock],
      students: [
        { id: firstStudentId, nim: "042111001", name: "Sarah Amanda" },
        { id: secondStudentId, nim: "042111002", name: "Budi Santoso" },
      ],
      lecturers: [
        {
          id: pjmkId,
          nip: "19800001",
          name: "drg. R. Aditya, Sp.KG",
          department: "Konservasi",
          active: true,
        },
      ],
      rosterMemberships: [{ classId, studentId: firstStudentId, active: true }],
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
      ],
      grades: [
        {
          classId,
          studentId: firstStudentId,
          grade: { method: "angka", numericGrade: 0, letterGrade: "E", revision: 1 },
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
    async requireAdministrator() {
      return identity;
    },
    documentsService: {
      async getDocumentModel(actor, request) {
        modelCalls += 1;

        return documentsService.getDocumentModel(actor, request);
      },
    },
  });

  return {
    classes,
    handlers,
    modelCalls: () => modelCalls,
  };
}

describe("operational document action handlers", () => {
  it("SEC-01 refuses unauthenticated callers before reading document models", async () => {
    const unauthorized = failure<Administrator>("UNAUTHENTICATED", "Sesi tidak sah.");
    const harness = createTestHarness(unauthorized);

    const result = await harness.handlers.getDocumentModel({ classId, kind: "dhk" });

    expect(result).toEqual(unauthorized);
    expect(harness.modelCalls()).toBe(0);
  });

  it("AC-OP-001.01 AC-OP-001.04 AC-OP-001.05 AC-KL-002.04 AC-KL-003.05 loads fresh DHK snapshots and returns EMPTY_ROSTER when empty", async () => {
    const harness = createTestHarness();

    const initial = await harness.handlers.getDocumentModel({ classId, kind: "dhk" });

    expect(initial).toMatchObject({
      ok: true,
      data: {
        kind: "dhk",
        meetingCount: 16,
        context: { pjmk: null },
        students: [{ studentId: firstStudentId, nim: "042111001" }],
      },
    });

    const added = await harness.classes.addStudents(admin, classId, [secondStudentId]);
    const assigned = await harness.classes.setPjmk(admin, classId, pjmkId);

    expect(added.ok && assigned.ok).toBe(true);

    const refreshed = await harness.handlers.getDocumentModel({ classId, kind: "dhk" });

    expect(refreshed).toMatchObject({
      ok: true,
      data: {
        kind: "dhk",
        context: { pjmk: { lecturer: { id: pjmkId, name: "drg. R. Aditya, Sp.KG" } } },
        students: [
          { studentId: firstStudentId, nim: "042111001" },
          { studentId: secondStudentId, nim: "042111002" },
        ],
      },
    });

    await harness.classes.removeStudent(admin, classId, firstStudentId);
    await harness.classes.removeStudent(admin, classId, secondStudentId);

    const empty = await harness.handlers.getDocumentModel({ classId, kind: "dhk" });

    expect(empty).toMatchObject({
      ok: false,
      error: { code: "EMPTY_ROSTER", message: "Kelas belum memiliki peserta aktif." },
    });
    expect(harness.modelCalls()).toBe(3);
  });

  it("AC-OP-002.01 AC-OP-002.02 loads DHUN snapshot with requested examType and grades", async () => {
    const harness = createTestHarness();

    const result = await harness.handlers.getDocumentModel({
      classId,
      kind: "dhun",
      examType: "uts",
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        kind: "dhun",
        examType: "uts",
        students: [
          { studentId: firstStudentId, nim: "042111001", numericGrade: 0, letterGrade: "E" },
        ],
      },
    });
  });
});
