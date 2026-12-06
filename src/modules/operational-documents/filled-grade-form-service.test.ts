import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import {
  createDhunTestServices,
  dhunClassId as classId,
  firstStudentId,
  secondStudentId,
  thirdStudentId,
} from "./dhun-test-fixtures";

describe("filled grade form service", () => {
  it("AC-OP-003.07 AC-OP-004.01 reads current grades with zero and direct-letter markers", async () => {
    const { documents } = await createDhunTestServices();

    const result = await documents.getDocumentModel(scaffoldAdministrator, {
      classId,
      kind: "filled-grade-form",
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        kind: "filled-grade-form",
        context: { id: classId, course: { name: "Metodologi Penelitian" } },
        students: [
          { studentId: firstStudentId, numericGrade: 0, letterGrade: "E" },
          { studentId: secondStudentId, numericGrade: null, letterGrade: "B+" },
          { studentId: thirdStudentId, numericGrade: null, letterGrade: null },
        ],
      },
    });
  });

  it("AC-OP-004.01 returns NO_SAVED_GRADES when active students have no saved grades", async () => {
    const { documents } = await createDhunTestServices({ withSavedGrades: false });

    const result = await documents.getDocumentModel(scaffoldAdministrator, {
      classId,
      kind: "filled-grade-form",
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "NO_SAVED_GRADES",
        message: "Belum ada nilai tersimpan untuk peserta aktif.",
      },
    });
  });

  it("AC-OP-004.01 returns EMPTY_ROSTER before checking for saved grades", async () => {
    const { documents } = await createDhunTestServices({ withRoster: false });

    const result = await documents.getDocumentModel(scaffoldAdministrator, {
      classId,
      kind: "filled-grade-form",
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "EMPTY_ROSTER", message: "Kelas belum memiliki peserta aktif." },
    });
  });
});
