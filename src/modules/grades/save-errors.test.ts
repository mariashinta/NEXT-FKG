import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { MemoryGradesRepository } from "./memory-repository";
import { createGradesService } from "./service";
import type { PreparedGradeEdits, SavedGradeCount } from "./types";

const classId = "bcd15fab-903c-4a44-9d90-bef74919953c";
const studentId = "19840597-731b-4ed2-b025-34e449ae334a";

class FailingGradesRepository extends MemoryGradesRepository {
  override async saveGradeEdits(
    _actorId: string,
    _classId: string,
    _input: PreparedGradeEdits,
  ): Promise<SavedGradeCount> {
    throw new Error("private database detail");
  }
}

describe("grade save errors", () => {
  it("returns NOT_FOUND when the class does not exist", async () => {
    const service = createGradesService(new MemoryGradesRepository());

    const result = await service.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 0,
      edits: [{ studentId, revision: null, method: "angka", numericGrade: 80 }],
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND", message: "Kelas tidak ditemukan." },
    });
  });

  it("maps repository failures to a safe INTERNAL_ERROR", async () => {
    const service = createGradesService(
      new FailingGradesRepository({
        classes: [{ id: classId, rosterVersion: 2 }],
        roster: [
          {
            classId,
            active: true,
            student: { studentId, nim: "042111001", name: "Ayu Mahasiswa" },
          },
        ],
      }),
    );

    const result = await service.saveGradeEdits(scaffoldAdministrator, classId, {
      rosterVersion: 2,
      edits: [{ studentId, revision: null, method: "angka", numericGrade: 80 }],
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Nilai belum dapat diproses. Coba lagi." },
    });
    expect(JSON.stringify(result)).not.toContain("private database detail");
  });
});
