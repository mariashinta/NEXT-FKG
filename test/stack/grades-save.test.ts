import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { classesDataService } from "@/server/classes";
import { gradesDataService } from "@/server/grades";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { nilai } from "@/server/db/schema";
import { and, eq } from "drizzle-orm";
import { createQaAdministratorId } from "./master-data-fixtures";
import { createClassesRosterFixture, removeClassesRosterFixture } from "./classes-roster-fixtures";

type GradeWriteContext = {
  administrator: Administrator;
  classId: string;
  studentIds: [string, string];
  rosterVersion: number;
};

let administrator: Administrator;

async function withGradeRoster<T>(
  operation: (context: GradeWriteContext) => Promise<T>,
): Promise<T> {
  const fixture = await createClassesRosterFixture(administrator);

  const studentIds: [string, string] = [
    fixture.eligibleStudents[0].id,
    fixture.eligibleStudents[1].id,
  ];

  try {
    const added = await classesDataService.addStudents(administrator, fixture.classId, studentIds);

    if (!added.ok) throw new Error(added.error.message);

    return await operation({
      administrator,
      classId: fixture.classId,
      studentIds,
      rosterVersion: added.data.rosterVersion,
    });
  } finally {
    await withIdentityRlsContext(administrator.id, async (transaction) => {
      await transaction.delete(nilai).where(eq(nilai.kelasId, fixture.classId));
    });

    await removeClassesRosterFixture(administrator, fixture);
  }
}

describe("grade batch persistence", () => {
  beforeAll(async () => {
    administrator = {
      id: await createQaAdministratorId(),
      fullName: "Administrator QA",
      role: "admin",
    };
  });

  afterAll(async () => closeDatabase());

  it("AC-OP-003.03 AC-UMUM.02 reads the latest committed numeric grades", async () => {
    await withGradeRoster(async ({ administrator: actor, classId, studentIds, rosterVersion }) => {
      const saved = await gradesDataService.saveGradeEdits(actor, classId, {
        rosterVersion,
        edits: [
          { studentId: studentIds[0], revision: null, method: "angka", numericGrade: 0 },
          { studentId: studentIds[1], revision: null, method: "angka", numericGrade: 100 },
        ],
      });

      const sheet = await gradesDataService.getGradeSheet(actor, classId);

      expect(saved).toEqual({ ok: true, data: { savedCount: 2 } });
      expect(sheet).toMatchObject({
        ok: true,
        data: {
          rows: [
            { studentId: studentIds[0], grade: { numericGrade: 0, letterGrade: "E", revision: 1 } },
            {
              studentId: studentIds[1],
              grade: { numericGrade: 100, letterGrade: "A", revision: 1 },
            },
          ],
        },
      });
    });
  });

  it("AC-OP-003.07 stores a letter without a number and preserves an untouched row", async () => {
    await withGradeRoster(async ({ administrator: actor, classId, studentIds, rosterVersion }) => {
      const initial = await gradesDataService.saveGradeEdits(actor, classId, {
        rosterVersion,
        edits: [
          { studentId: studentIds[0], revision: null, method: "angka", numericGrade: 85 },
          { studentId: studentIds[1], revision: null, method: "angka", numericGrade: 75 },
        ],
      });

      const saved = await gradesDataService.saveGradeEdits(actor, classId, {
        rosterVersion,
        edits: [{ studentId: studentIds[0], revision: 1, method: "huruf", letterGrade: "C+" }],
      });

      const savedBy = await withIdentityRlsContext(actor.id, async (transaction) => {
        const [row] = await transaction
          .select({ inputBy: nilai.inputBy })
          .from(nilai)
          .where(and(eq(nilai.kelasId, classId), eq(nilai.mahasiswaId, studentIds[0])));

        return row;
      });

      const sheet = await gradesDataService.getGradeSheet(actor, classId);

      expect(initial).toEqual({ ok: true, data: { savedCount: 2 } });
      expect(saved).toEqual({ ok: true, data: { savedCount: 1 } });
      expect(savedBy).toEqual({ inputBy: actor.id });
      expect(sheet).toMatchObject({
        ok: true,
        data: {
          rows: [
            {
              studentId: studentIds[0],
              grade: { method: "huruf", numericGrade: null, letterGrade: "C+", revision: 2 },
            },
            {
              studentId: studentIds[1],
              grade: { method: "angka", numericGrade: 75, letterGrade: "B+", revision: 1 },
            },
          ],
        },
      });
    });
  });

  it("AC-OP-003.05 AC-UMUM.03 serializes concurrent writes and preserves data after a stale batch", async () => {
    await withGradeRoster(async ({ administrator: actor, classId, studentIds, rosterVersion }) => {
      const concurrent = await Promise.all([
        gradesDataService.saveGradeEdits(actor, classId, {
          rosterVersion,
          edits: [{ studentId: studentIds[0], revision: null, method: "angka", numericGrade: 85 }],
        }),
        gradesDataService.saveGradeEdits(actor, classId, {
          rosterVersion,
          edits: [{ studentId: studentIds[0], revision: null, method: "angka", numericGrade: 75 }],
        }),
      ]);

      expect(concurrent.filter((result) => result.ok)).toHaveLength(1);
      expect(concurrent.filter((result) => !result.ok)).toMatchObject([
        { ok: false, error: { code: "GRADE_SHEET_CONFLICT" } },
      ]);

      const beforeConflict = await gradesDataService.getGradeSheet(actor, classId);

      if (!beforeConflict.ok) throw new Error(beforeConflict.error.message);

      const batch = await gradesDataService.saveGradeEdits(actor, classId, {
        rosterVersion,
        edits: [
          { studentId: studentIds[1], revision: null, method: "angka", numericGrade: 95 },
          { studentId: studentIds[0], revision: null, method: "huruf", letterGrade: "B" },
        ],
      });

      const afterBatch = await gradesDataService.getGradeSheet(actor, classId);

      expect(afterBatch).toEqual(beforeConflict);

      const rosterChange = await classesDataService.removeStudent(actor, classId, studentIds[1]);

      const staleRoster = await gradesDataService.saveGradeEdits(actor, classId, {
        rosterVersion,
        edits: [{ studentId: studentIds[0], revision: 1, method: "angka", numericGrade: 91 }],
      });

      const afterConflict = await gradesDataService.getGradeSheet(actor, classId);

      expect(batch).toMatchObject({ ok: false, error: { code: "GRADE_SHEET_CONFLICT" } });
      expect(rosterChange.ok).toBe(true);
      expect(staleRoster).toMatchObject({
        ok: false,
        error: { code: "GRADE_SHEET_CONFLICT" },
      });
      expect(afterConflict).toMatchObject({
        ok: true,
        data: {
          rows: [{ studentId: studentIds[0], grade: { revision: 1 } }],
        },
      });
    });
  });
});
