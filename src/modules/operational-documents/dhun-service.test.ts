import { describe, expect, it } from "vitest";
import { classRecordMock } from "@/modules/classes";
import { scaffoldAdministrator } from "@/modules/identity";
import { failure } from "@/modules/shared";
import {
  createDhunTestServices,
  dhunClassId as classId,
  firstPengampuId,
  firstStudentId,
  secondPengampuId,
  secondStudentId,
  thirdStudentId,
} from "./dhun-test-fixtures";
import { MemoryOperationalDocumentsRepository, createOperationalDocumentsService } from "./index";

describe("DHUN operational document service", () => {
  it("AC-OP-002.01 AC-OP-002.02 AC-KL-003.04 projects examType, assignments, zero scores, direct letters, and ungraded rows from the snapshot", async () => {
    const { documents } = await createDhunTestServices();

    const uts = await documents.getDocumentModel(scaffoldAdministrator, {
      classId,
      kind: "dhun",
      examType: "uts",
    });

    expect(uts).toMatchObject({
      ok: true,
      data: {
        kind: "dhun",
        examType: "uts",
        context: {
          id: classId,
          name: classRecordMock.name,
          pjmk: { lecturer: { name: "drg. R. Aditya, Sp.KG" } },
          lecturers: [{ lecturer: { name: "drg. Maya Putri, Sp.KG" } }],
        },
        students: [
          { studentId: firstStudentId, nim: "042111001", numericGrade: 0, letterGrade: "E" },
          { studentId: secondStudentId, nim: "042111002", numericGrade: null, letterGrade: "B+" },
          { studentId: thirdStudentId, nim: "042111003", numericGrade: null, letterGrade: null },
        ],
      },
    });
  });

  it("AC-OP-002.01 rejects invalid examType values and maps missing or unavailable snapshots", async () => {
    const { documents, classes } = await createDhunTestServices();
    // SAFETY: this models an invalid examType payload at the untrusted caller boundary.
    const invalidExamRequest = { classId, kind: "dhun", examType: "midterm" } as never;
    // SAFETY: this models a missing examType payload at the untrusted caller boundary.
    const missingExamRequest = { classId, kind: "dhun" } as never;

    const invalidExam = await documents.getDocumentModel(scaffoldAdministrator, invalidExamRequest);
    const missingExam = await documents.getDocumentModel(scaffoldAdministrator, missingExamRequest);

    expect(invalidExam).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
    expect(missingExam).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });

    const missing = await documents.getDocumentModel(scaffoldAdministrator, {
      classId: "00000000-0000-4000-8000-000000000099",
      kind: "dhun",
      examType: "uas",
    });

    expect(missing).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

    const unavailableDocuments = createOperationalDocumentsService({
      repository: new MemoryOperationalDocumentsRepository(),
      classSnapshots: classes,
      gradedSnapshots: {
        async getGradedDocumentSnapshot() {
          return failure("INTERNAL_ERROR", "db down");
        },
      },
    });

    const unavailable = await unavailableDocuments.getDocumentModel(scaffoldAdministrator, {
      classId,
      kind: "dhun",
      examType: "uas",
    });

    expect(unavailable).toMatchObject({ ok: false, error: { code: "DEPENDENCY_UNAVAILABLE" } });
  });

  it("AC-OP-002.04 returns EMPTY_ROSTER for DHUN when the class has no active students", async () => {
    const { documents } = await createDhunTestServices({ withRoster: false });

    const modelResult = await documents.getDocumentModel(scaffoldAdministrator, {
      classId,
      kind: "dhun",
      examType: "uas",
    });

    const downloadResult = await documents.renderDownload(
      scaffoldAdministrator,
      { classId, kind: "dhun", examType: "uts" },
      "pdf",
    );

    expect(modelResult).toMatchObject({
      ok: false,
      error: { code: "EMPTY_ROSTER", message: "Kelas belum memiliki peserta aktif." },
    });
    expect(downloadResult).toMatchObject({
      ok: false,
      error: { code: "EMPTY_ROSTER", message: "Kelas belum memiliki peserta aktif." },
    });
  });

  it("AC-OP-002.03 and AC-KL-003.05 rereads updated roster, grades, PJMK, and Pengampu for UAS/UTS", async () => {
    const { classes, grades, documents } = await createDhunTestServices();

    const removed = await classes.removeStudent(scaffoldAdministrator, classId, firstStudentId);

    const saved = await grades.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 3,
      edits: [{ studentId: thirdStudentId, revision: null, method: "angka", numericGrade: 88.5 }],
    });

    const initialContext = await classes.getClassContext(scaffoldAdministrator, classId);

    if (!removed.ok || !saved.ok || !initialContext.ok) {
      throw new Error("Fixture update failed.");
    }

    const oldAssignmentId = initialContext.data.lecturers[0]?.assignmentId;

    if (!oldAssignmentId) throw new Error("Expected initial Pengampu assignment.");

    const swappedPjmk = await classes.setPjmk(scaffoldAdministrator, classId, firstPengampuId);

    const removedPengampu = await classes.removeAssignment(
      scaffoldAdministrator,
      classId,
      oldAssignmentId,
    );

    const addedPengampu = await classes.addLecturers(scaffoldAdministrator, classId, [
      secondPengampuId,
    ]);

    expect(swappedPjmk.ok && removedPengampu.ok && addedPengampu.ok).toBe(true);

    const refreshed = await documents.getDocumentModel(scaffoldAdministrator, {
      classId,
      kind: "dhun",
      examType: "uas",
    });

    expect(refreshed).toMatchObject({
      ok: true,
      data: {
        kind: "dhun",
        examType: "uas",
        context: {
          pjmk: { lecturer: { id: firstPengampuId, name: "drg. Maya Putri, Sp.KG" } },
          lecturers: [{ lecturer: { id: secondPengampuId, name: "drg. Hendra Wijaya, Sp.BM" } }],
        },
        students: [
          { studentId: secondStudentId, numericGrade: null, letterGrade: "B+" },
          { studentId: thirdStudentId, numericGrade: 88.5, letterGrade: "A" },
        ],
      },
    });
  });
});
