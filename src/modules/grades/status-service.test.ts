import { describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { success } from "@/modules/shared";
import { MemoryGradesRepository, createGradesService } from "./index";

const classId = "bcd15fab-903c-4a44-9d90-bef74919953c";
const studentOne = "11111111-1111-4111-8111-111111111111";
const studentTwo = "22222222-2222-4222-8222-222222222222";

const admin: Administrator = {
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
};

function repository() {
  return new MemoryGradesRepository({
    classes: [{ id: classId, rosterVersion: 1 }],
    roster: [
      {
        classId,
        active: true,
        student: { studentId: studentOne, nim: "042111001", name: "Sarah Amanda" },
      },
      {
        classId,
        active: true,
        student: { studentId: studentTwo, nim: "042111002", name: "Budi Santoso" },
      },
    ],
  });
}

describe("grade status service", () => {
  it("AC-UI-001.13 defaults every roster row to Belum Input", async () => {
    const service = createGradesService(repository());

    const result = await service.getGradeSheet(admin, classId);

    expect(result.ok).toBe(true);

    if (!result.ok) return;

    expect(result.data.rows.map((row) => row.statusNilai)).toEqual(["belum_input", "belum_input"]);
  });

  it("AC-UI-001.13 keeps a separate status for each student across a reload", async () => {
    const memory = repository();
    const service = createGradesService(memory);

    const first = await service.saveGradeStatus(admin, classId, {
      studentId: studentOne,
      status: "sementara",
    });

    const second = await service.saveGradeStatus(admin, classId, {
      studentId: studentTwo,
      status: "final",
    });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);

    const reloaded = await service.getGradeSheet(admin, classId);

    expect(reloaded.ok).toBe(true);

    if (!reloaded.ok) return;

    expect(reloaded.data.rows.find((row) => row.studentId === studentOne)?.statusNilai).toBe(
      "sementara",
    );
    expect(reloaded.data.rows.find((row) => row.studentId === studentTwo)?.statusNilai).toBe(
      "final",
    );
  });

  it("AC-UI-001.13 keeps the stored grade when only the status changes", async () => {
    const memory = repository();
    const service = createGradesService(memory);

    await service.saveGradeEdits(admin, classId, {
      rosterVersion: 1,
      edits: [{ studentId: studentOne, revision: null, method: "angka", numericGrade: 88 }],
    });

    const saved = await service.saveGradeStatus(admin, classId, {
      studentId: studentOne,
      status: "final",
    });

    expect(saved.ok).toBe(true);

    const reloaded = await service.getGradeSheet(admin, classId);

    if (!reloaded.ok) throw new Error("expected a grade sheet");

    expect(reloaded.data.rows.find((row) => row.studentId === studentOne)?.grade).toEqual({
      method: "angka",
      numericGrade: 88,
      letterGrade: "A",
      revision: 1,
    });
  });

  it("AC-UI-001.13 refuses an unknown status and a student outside the active roster", async () => {
    const service = createGradesService(repository());

    const unknown = await service.saveGradeStatus(admin, classId, {
      studentId: studentOne,
      // @ts-expect-error the service boundary must reject values outside the union.
      status: "draft",
    });

    const outsider = await service.saveGradeStatus(admin, classId, {
      studentId: "99999999-9999-4999-8999-999999999999",
      status: "final",
    });

    expect(unknown).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
    expect(outsider).toMatchObject({ ok: false, error: { code: "INVALID_STUDENT" } });
  });

  it("AC-UI-001.13 reports a missing class as NOT_FOUND", async () => {
    const service = createGradesService(new MemoryGradesRepository());

    expect(await service.getGradeSheet(admin, classId)).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(
      await service.saveGradeStatus(admin, classId, {
        studentId: studentOne,
        status: "final",
      }),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("AC-UI-001.13 returns a serialisable success payload", async () => {
    const service = createGradesService(repository());

    expect(
      await service.saveGradeStatus(admin, classId, {
        studentId: studentOne,
        status: "final",
      }),
    ).toEqual(success({ studentId: studentOne, statusNilai: "final" }));
  });
});
