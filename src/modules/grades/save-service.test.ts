import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { createGradesService } from "./service";
import { MemoryGradesRepository } from "./memory-repository";

const classId = "bcd15fab-903c-4a44-9d90-bef74919953c";
const studentId = "19840597-731b-4ed2-b025-34e449ae334a";
const secondStudentId = "8a2714aa-a49b-46eb-a7fd-1220aeaf8a64";

function createService() {
  const repository = new MemoryGradesRepository({
    classes: [{ id: classId, rosterVersion: 2 }],
    roster: [
      {
        classId,
        active: true,
        student: { studentId, nim: "042111001", name: "Ayu Mahasiswa" },
      },
    ],
  });

  return { repository, service: createGradesService(repository) };
}

describe("save grade edits", () => {
  it.each([
    [85, "A"],
    [75, "B+"],
    [65, "B"],
    [55, "C+"],
    [45, "C"],
    [35, "D"],
  ] as const)("AC-OP-003.02 saves %s as %s", async (numericGrade, letterGrade) => {
    const { service } = createService();

    const result = await service.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 2,
      edits: [{ studentId, revision: null, method: "angka", numericGrade }],
    });

    const sheet = await service.getGradeSheet(scaffoldAdministrator, classId);

    expect(result).toMatchObject({ ok: true, data: { savedCount: 1 } });
    expect(sheet).toMatchObject({
      ok: true,
      data: {
        rows: [
          {
            studentId,
            grade: { method: "angka", numericGrade, letterGrade, revision: 1 },
          },
        ],
      },
    });
  });

  it.each([
    [0, "E"],
    [100, "A"],
  ] as const)("AC-OP-003.03 saves boundary score %s as %s", async (numericGrade, letterGrade) => {
    const { service } = createService();

    const result = await service.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 2,
      edits: [{ studentId, revision: null, method: "angka", numericGrade }],
    });

    const sheet = await service.getGradeSheet(scaffoldAdministrator, classId);

    expect(result).toMatchObject({ ok: true, data: { savedCount: 1 } });
    expect(sheet).toMatchObject({
      ok: true,
      data: {
        rows: [
          {
            studentId,
            grade: { method: "angka", numericGrade, letterGrade, revision: 1 },
          },
        ],
      },
    });
  });

  it("AC-OP-003.05 updates the revision and reloads the saved grade for its student", async () => {
    const repository = new MemoryGradesRepository({
      classes: [{ id: classId, rosterVersion: 2 }],
      roster: [
        {
          classId,
          active: true,
          student: { studentId, nim: "042111001", name: "Ayu Mahasiswa" },
        },
      ],
      grades: [
        {
          classId,
          studentId,
          grade: { method: "angka", numericGrade: 85, letterGrade: "A", revision: 3 },
        },
      ],
    });

    const service = createGradesService(repository);

    const saved = await service.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 2,
      edits: [{ studentId, revision: 3, method: "angka", numericGrade: 91.5 }],
    });

    const reloaded = await service.getGradeSheet(scaffoldAdministrator, classId);

    expect(saved).toMatchObject({ ok: true, data: { savedCount: 1 } });
    expect(reloaded).toMatchObject({
      ok: true,
      data: {
        rows: [
          {
            studentId,
            grade: { method: "angka", numericGrade: 91.5, letterGrade: "A", revision: 4 },
          },
        ],
      },
    });
  });

  it("AC-OP-003.07 stores a direct letter without a number and preserves other rows", async () => {
    const repository = new MemoryGradesRepository({
      classes: [{ id: classId, rosterVersion: 2 }],
      roster: [
        {
          classId,
          active: true,
          student: { studentId, nim: "042111001", name: "Ayu Mahasiswa" },
        },
        {
          classId,
          active: true,
          student: { studentId: secondStudentId, nim: "042111002", name: "Budi Mahasiswa" },
        },
      ],
      grades: [
        {
          classId,
          studentId,
          grade: { method: "angka", numericGrade: 85, letterGrade: "A", revision: 2 },
        },
        {
          classId,
          studentId: secondStudentId,
          grade: { method: "angka", numericGrade: 75, letterGrade: "B+", revision: 5 },
        },
      ],
    });

    const service = createGradesService(repository);

    const saved = await service.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 2,
      edits: [{ studentId, revision: 2, method: "huruf", letterGrade: "C+" }],
    });

    const reloaded = await service.getGradeSheet(scaffoldAdministrator, classId);

    expect(saved).toMatchObject({ ok: true, data: { savedCount: 1 } });
    expect(reloaded).toMatchObject({
      ok: true,
      data: {
        rows: [
          {
            studentId,
            grade: { method: "huruf", numericGrade: null, letterGrade: "C+", revision: 3 },
          },
          {
            studentId: secondStudentId,
            grade: { method: "angka", numericGrade: 75, letterGrade: "B+", revision: 5 },
          },
        ],
      },
    });
  });

  it("AC-OP-003.05 rejects a stale row revision without partially saving the batch", async () => {
    const repository = new MemoryGradesRepository({
      classes: [{ id: classId, rosterVersion: 2 }],
      roster: [
        {
          classId,
          active: true,
          student: { studentId, nim: "042111001", name: "Ayu Mahasiswa" },
        },
        {
          classId,
          active: true,
          student: { studentId: secondStudentId, nim: "042111002", name: "Budi Mahasiswa" },
        },
      ],
      grades: [
        {
          classId,
          studentId: secondStudentId,
          grade: { method: "angka", numericGrade: 75, letterGrade: "B+", revision: 3 },
        },
      ],
    });

    const service = createGradesService(repository);

    const result = await service.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 2,
      edits: [
        { studentId, revision: null, method: "angka", numericGrade: 95 },
        { studentId: secondStudentId, revision: 2, method: "huruf", letterGrade: "B" },
      ],
    });

    const sheet = await service.getGradeSheet(scaffoldAdministrator, classId);

    expect(result).toMatchObject({ ok: false, error: { code: "GRADE_SHEET_CONFLICT" } });
    expect(sheet).toMatchObject({
      ok: true,
      data: {
        rows: [
          { studentId, grade: null },
          {
            studentId: secondStudentId,
            grade: { numericGrade: 75, letterGrade: "B+", revision: 3 },
          },
        ],
      },
    });
  });
});
