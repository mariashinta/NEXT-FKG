import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { createGradeSheetService } from "./service";
import { convertNumericGrade } from "./grade-conversion";
import { MemoryGradesRepository } from "./memory-repository";
import type { StoredGrade } from "./types";

const classId = "bcd15fab-903c-4a44-9d90-bef74919953c";
const otherClassId = "a321e5f1-0a4b-45ed-a067-d13d8f031025";
const emptyClassId = "b1ed7534-f449-47b9-a12a-eebea84d37ce";
const firstStudentId = "19840597-731b-4ed2-b025-34e449ae334a";
const secondStudentId = "8a2714aa-a49b-46eb-a7fd-1220aeaf8a64";
const otherStudentId = "c2196996-9e11-4bcf-a539-83e7cc0fa3e7";

function createService(
  input: {
    classes?: { id: string; rosterVersion: number }[];
    roster?: {
      classId: string;
      active: boolean;
      student: { studentId: string; nim: string; name: string };
    }[];
    grades?: {
      classId: string;
      studentId: string;
      grade: StoredGrade;
    }[];
  } = {},
) {
  return createGradeSheetService(new MemoryGradesRepository(input));
}

describe("grade sheet service", () => {
  it("AC-OP-003.01 pairs the stored input method with each active student", async () => {
    const service = createService({
      classes: [{ id: classId, rosterVersion: 3 }],
      roster: [
        {
          classId,
          active: true,
          student: { studentId: secondStudentId, nim: "042111002", name: "Budi Mahasiswa" },
        },
        {
          classId,
          active: true,
          student: { studentId: firstStudentId, nim: "042111001", name: "Ayu Mahasiswa" },
        },
      ],
      grades: [
        {
          classId,
          studentId: firstStudentId,
          grade: { method: "angka", numericGrade: 85, letterGrade: "A", revision: 2 },
        },
        {
          classId,
          studentId: secondStudentId,
          grade: { method: "huruf", numericGrade: null, letterGrade: "B+", revision: 4 },
        },
      ],
    });

    const result = await service.getGradeSheet(scaffoldAdministrator, classId);

    expect(result).toMatchObject({
      ok: true,
      data: {
        classId,
        rosterVersion: 3,
        rows: [
          { studentId: firstStudentId, grade: { method: "angka", revision: 2 } },
          {
            studentId: secondStudentId,
            grade: { method: "huruf", numericGrade: null, letterGrade: "B+", revision: 4 },
          },
        ],
      },
    });
  });

  it.each([
    [85, "A"],
    [84.99, "B+"],
    [75, "B+"],
    [74.99, "B"],
    [65, "B"],
    [64.99, "C+"],
    [55, "C+"],
    [54.99, "C"],
    [45, "C"],
    [44.99, "D"],
    [35, "D"],
    [34.99, "E"],
  ] as const)("AC-OP-003.02 converts %s to %s", (numericGrade, letterGrade) => {
    expect(convertNumericGrade(numericGrade)).toBe(letterGrade);
  });

  it("AC-OP-003.03 converts 0 to E and 100 to A", () => {
    expect(convertNumericGrade(0)).toBe("E");
    expect(convertNumericGrade(100)).toBe("A");
  });

  it("AC-OP-003.05 returns the saved grade, method, and revision for its student", async () => {
    const service = createService({
      classes: [{ id: classId, rosterVersion: 1 }],
      roster: [
        {
          classId,
          active: true,
          student: { studentId: firstStudentId, nim: "042111001", name: "Ayu Mahasiswa" },
        },
      ],
      grades: [
        {
          classId,
          studentId: firstStudentId,
          grade: { method: "angka", numericGrade: 75, letterGrade: "B+", revision: 5 },
        },
      ],
    });

    const result = await service.getGradeSheet(scaffoldAdministrator, classId);

    expect(result).toMatchObject({
      ok: true,
      data: {
        rows: [
          {
            studentId: firstStudentId,
            grade: { method: "angka", numericGrade: 75, letterGrade: "B+", revision: 5 },
          },
        ],
      },
    });
  });

  it("AC-OP-003.06 returns only active members of the requested class and null for unsaved grades", async () => {
    const service = createService({
      classes: [
        { id: classId, rosterVersion: 6 },
        { id: otherClassId, rosterVersion: 2 },
        { id: emptyClassId, rosterVersion: 4 },
      ],
      roster: [
        {
          classId,
          active: true,
          student: { studentId: firstStudentId, nim: "042111002", name: "Ayu Mahasiswa" },
        },
        {
          classId,
          active: false,
          student: { studentId: secondStudentId, nim: "042111001", name: "Budi Mahasiswa" },
        },
        {
          classId: otherClassId,
          active: true,
          student: { studentId: otherStudentId, nim: "042111000", name: "Citra Mahasiswa" },
        },
      ],
      grades: [
        {
          classId,
          studentId: secondStudentId,
          grade: { method: "huruf", numericGrade: null, letterGrade: "C", revision: 1 },
        },
      ],
    });

    const activeSheet = await service.getGradeSheet(scaffoldAdministrator, classId);
    const otherSheet = await service.getGradeSheet(scaffoldAdministrator, otherClassId);
    const emptySheet = await service.getGradeSheet(scaffoldAdministrator, emptyClassId);

    expect(activeSheet).toMatchObject({
      ok: true,
      data: {
        rosterVersion: 6,
        rows: [{ studentId: firstStudentId, nim: "042111002", grade: null }],
      },
    });
    expect(otherSheet).toMatchObject({
      ok: true,
      data: {
        classId: otherClassId,
        rows: [{ studentId: otherStudentId, name: "Citra Mahasiswa", grade: null }],
      },
    });
    expect(emptySheet).toMatchObject({
      ok: true,
      data: { classId: emptyClassId, rosterVersion: 4, rows: [] },
    });
  });

  it("returns NOT_FOUND when the class is not visible", async () => {
    const result = await createService().getGradeSheet(scaffoldAdministrator, classId);

    expect(result).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("returns VALIDATION_ERROR for a malformed class ID", async () => {
    const result = await createService().getGradeSheet(scaffoldAdministrator, "not-a-uuid");

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
  });

  it("returns INTERNAL_ERROR instead of exposing an invalid stored grade", async () => {
    const service = createService({
      classes: [{ id: classId, rosterVersion: 0 }],
      roster: [
        {
          classId,
          active: true,
          student: { studentId: firstStudentId, nim: "042111001", name: "Ayu Mahasiswa" },
        },
      ],
      grades: [
        {
          classId,
          studentId: firstStudentId,
          grade: { method: "angka", numericGrade: 101, letterGrade: "A", revision: 1 },
        },
      ],
    });

    const result = await service.getGradeSheet(scaffoldAdministrator, classId);

    expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
  });

  it("returns null for incomplete or out-of-range conversion input", () => {
    expect(convertNumericGrade(null)).toBeNull();
    expect(convertNumericGrade(undefined)).toBeNull();
    expect(convertNumericGrade(Number.NaN)).toBeNull();
    expect(convertNumericGrade(-0.01)).toBeNull();
    expect(convertNumericGrade(100.01)).toBeNull();
  });
});
