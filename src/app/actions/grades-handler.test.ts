import { describe, expect, it } from "vitest";
import { MemoryGradesRepository, createGradesService } from "@/modules/grades";
import { failure, success } from "@/modules/shared";
import type { Administrator } from "@/modules/identity";
import type { Result } from "@/modules/shared";
import { createGradeActionHandlers } from "./grades-handler";

const classId = "bcd15fab-903c-4a44-9d90-bef74919953c";
const studentId = "19840597-731b-4ed2-b025-34e449ae334a";

const admin: Administrator = {
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
};

function createTestHarness(identity: Result<Administrator> = success(admin)) {
  const revalidatedPaths: string[] = [];
  let getCalls = 0;
  let saveCalls = 0;

  const repository = new MemoryGradesRepository({
    classes: [{ id: classId, rosterVersion: 2 }],
    roster: [
      {
        classId,
        active: true,
        student: { studentId, nim: "042111001", name: "Sarah Amanda" },
      },
    ],
  });

  const baseService = createGradesService(repository);

  const handlers = createGradeActionHandlers({
    async requireAdministrator() {
      return identity;
    },
    gradesService: {
      async getGradeSheet(actor, targetClassId) {
        getCalls += 1;

        return baseService.getGradeSheet(actor, targetClassId);
      },
      async saveGradeEdits(actor, targetClassId, input) {
        saveCalls += 1;

        return baseService.saveGradeEdits(actor, targetClassId, input);
      },
      async saveGradeStatus(actor, targetClassId, input) {
        return baseService.saveGradeStatus(actor, targetClassId, input);
      },
    },
    revalidatePath(path) {
      revalidatedPaths.push(path);
    },
  });

  return {
    handlers,
    revalidatedPaths,
    getCalls: () => getCalls,
    saveCalls: () => saveCalls,
  };
}

describe("grade action handlers", () => {
  it("SEC-01 refuses unauthenticated requests before calling the grades service or revalidating", async () => {
    const unauthorized = failure<Administrator>("UNAUTHENTICATED", "Sesi tidak sah.");
    const harness = createTestHarness(unauthorized);

    const sheetResult = await harness.handlers.getGradeSheet(classId);

    const saveResult = await harness.handlers.saveGradeEdits(classId, {
      rosterVersion: 2,
      edits: [{ studentId, revision: null, method: "angka", numericGrade: 85 }],
    });

    expect(sheetResult).toEqual(unauthorized);
    expect(saveResult).toEqual(unauthorized);
    expect(harness.getCalls()).toBe(0);
    expect(harness.saveCalls()).toBe(0);
    expect(harness.revalidatedPaths).toEqual([]);
  });

  it("AC-OP-003.05 AC-OP-003.07 saves edits with the verified actor, revalidates grade paths, and reloads the updated sheet", async () => {
    const harness = createTestHarness();

    const saveResult = await harness.handlers.saveGradeEdits(classId, {
      rosterVersion: 2,
      edits: [{ studentId, revision: null, method: "huruf", letterGrade: "B+" }],
    });

    const reloaded = await harness.handlers.getGradeSheet(classId);

    expect(saveResult).toEqual({ ok: true, data: { savedCount: 1 } });
    expect(harness.revalidatedPaths).toEqual([
      `/kelas/${classId}`,
      `/kelas/${classId}/nilai`,
      `/kelas/${classId}/dhu`,
    ]);
    expect(reloaded).toEqual({
      ok: true,
      data: {
        classId,
        rosterVersion: 2,
        rows: [
          {
            studentId,
            nim: "042111001",
            name: "Sarah Amanda",
            grade: { method: "huruf", numericGrade: null, letterGrade: "B+", revision: 1 },
            statusNilai: "belum_input",
          },
        ],
      },
    });
  });

  it("AC-OP-003.05 skips path revalidation when save fails with a conflict", async () => {
    const harness = createTestHarness();

    const conflictResult = await harness.handlers.saveGradeEdits(classId, {
      rosterVersion: 1,
      edits: [{ studentId, revision: null, method: "angka", numericGrade: 80 }],
    });

    expect(conflictResult).toMatchObject({ ok: false, error: { code: "GRADE_SHEET_CONFLICT" } });
    expect(harness.revalidatedPaths).toEqual([]);
  });
});
