import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { MemoryGradesRepository } from "./memory-repository";
import { createGradesService } from "./service";

const classId = "bcd15fab-903c-4a44-9d90-bef74919953c";
const otherClassId = "a321e5f1-0a4b-45ed-a067-d13d8f031025";
const studentId = "19840597-731b-4ed2-b025-34e449ae334a";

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

describe("grade edit validation", () => {
  it.each([
    ["below zero", -1],
    ["above 100", 100.01],
    ["more than two decimal places", 85.123],
    ["not a finite number", Number.NaN],
  ] as const)("AC-OP-003.04 rejects a numeric grade %s", async (_caseName, numericGrade) => {
    const { service } = createService();

    const result = await service.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 2,
      edits: [{ studentId, revision: null, method: "angka", numericGrade }],
    });

    const sheet = await service.getGradeSheet(scaffoldAdministrator, classId);

    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR", issues: [{ field: "edits.0.numericGrade" }] },
    });
    expect(sheet).toMatchObject({ ok: true, data: { rows: [{ studentId, grade: null }] } });
  });

  it("AC-OP-003.04 rejects a letter outside the allowed choices", async () => {
    const { service } = createService();
    // SAFETY: this models an invalid payload at the untrusted server boundary.
    const edits = [{ studentId, revision: null, method: "huruf", letterGrade: "F" }] as never;

    const result = await service.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 2,
      edits,
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR", issues: [{ field: "edits.0.letterGrade" }] },
    });
  });

  it("AC-OP-003.04 rejects fields from a different input method", async () => {
    const { service } = createService();

    // SAFETY: this models extra fields a caller can send outside TypeScript.
    const edits = [
      { studentId, revision: null, method: "huruf", letterGrade: "B", numericGrade: 80 },
    ] as never;

    const result = await service.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 2,
      edits,
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: [{ field: "edits.0" }],
      },
    });
  });

  it("AC-OP-003.04 rejects duplicate student edits", async () => {
    const { service } = createService();

    const result = await service.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 2,
      edits: [
        { studentId, revision: null, method: "angka", numericGrade: 80 },
        { studentId, revision: null, method: "huruf", letterGrade: "B" },
      ],
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR", issues: [{ field: "edits.1.studentId" }] },
    });
  });

  it("AC-OP-003.04 rejects a payload-supplied class ID", async () => {
    const repository = new MemoryGradesRepository({
      classes: [
        { id: classId, rosterVersion: 0 },
        { id: otherClassId, rosterVersion: 2 },
      ],
      roster: [
        {
          classId: otherClassId,
          active: true,
          student: { studentId, nim: "042111001", name: "Ayu Mahasiswa" },
        },
      ],
    });

    const service = createGradesService(repository);

    // SAFETY: this models a caller adding an unauthorized class reference.
    const input = {
      classId: otherClassId,
      rosterVersion: 2,
      edits: [{ studentId, revision: null, method: "angka", numericGrade: 80 }],
    } as never;

    const result = await service.saveGradeEdits(scaffoldAdministrator, classId, input);
    const otherSheet = await service.getGradeSheet(scaffoldAdministrator, otherClassId);

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
    expect(otherSheet).toMatchObject({
      ok: true,
      data: { rows: [{ studentId, grade: null }] },
    });
  });
});
