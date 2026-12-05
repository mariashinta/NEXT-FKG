import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { classesDataService } from "@/server/classes";
import { closeDatabase } from "@/server/db/database";
import { gradesDataService as grades } from "@/server/grades";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { createClassesRosterFixture, removeClassesRosterFixture } from "./classes-roster-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";
import type { ClassesRosterFixture } from "./classes-roster-fixtures";

let administrator: Administrator | null = null;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

async function withRosterFixture<Result>(
  operation: (fixture: ClassesRosterFixture, actor: Administrator) => Promise<Result>,
): Promise<Result> {
  const actor = requireAdministrator();
  const fixture = await createClassesRosterFixture(actor);

  try {
    return await operation(fixture, actor);
  } finally {
    await withIdentityRlsContext(actor.id, (transaction) =>
      transaction.execute(sql`DELETE FROM academic.nilai WHERE kelas_id = ${fixture.classId}`),
    );
    await removeClassesRosterFixture(actor, fixture);
  }
}

async function addFirstStudent(
  fixture: ClassesRosterFixture,
  actor: Administrator,
): Promise<{ id: string; nim: string }> {
  const student = fixture.eligibleStudents[0];

  if (!student) throw new Error("Eligible student fixture is incomplete.");

  const result = await classesDataService.addStudents(actor, fixture.classId, [student.id]);

  if (!result.ok) throw new Error(result.error.message);

  return student;
}

describe("grade sheet PostgreSQL repository", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-OP-003.01 reads the roster version and paired stored method and revision in one snapshot", async () => {
    await withRosterFixture(async (fixture, actor) => {
      const student = await addFirstStudent(fixture, actor);
      const unsaved = await grades.getGradeSheet(actor, fixture.classId);

      expect(unsaved).toMatchObject({
        ok: true,
        data: {
          rosterVersion: 1,
          rows: [{ studentId: student.id, nim: student.nim, grade: null }],
        },
      });

      await withIdentityRlsContext(actor.id, (transaction) =>
        transaction.execute(sql`
          INSERT INTO academic.nilai (
            kelas_id, mahasiswa_id, metode_input, nilai_angka, nilai_huruf, input_by, revision
          ) VALUES (
            ${fixture.classId}, ${student.id}, 'angka'::academic.metode_nilai,
            85, 'A'::academic.nilai_huruf, ${actor.id}, 3
          )
        `),
      );

      const saved = await grades.getGradeSheet(actor, fixture.classId);

      expect(saved).toMatchObject({
        ok: true,
        data: {
          classId: fixture.classId,
          rosterVersion: 1,
          rows: [
            {
              studentId: student.id,
              grade: { method: "angka", numericGrade: 85, letterGrade: "A", revision: 3 },
            },
          ],
        },
      });
    });
  });

  it("AC-OP-003.05 hides an inactive member's grade and restores it after reactivation", async () => {
    await withRosterFixture(async (fixture, actor) => {
      const student = await addFirstStudent(fixture, actor);

      await withIdentityRlsContext(actor.id, (transaction) =>
        transaction.execute(sql`
          INSERT INTO academic.nilai (
            kelas_id, mahasiswa_id, metode_input, nilai_angka, nilai_huruf, input_by, revision
          ) VALUES (
            ${fixture.classId}, ${student.id}, 'huruf'::academic.metode_nilai,
            NULL, 'B+'::academic.nilai_huruf, ${actor.id}, 2
          )
        `),
      );

      const removed = await classesDataService.removeStudent(actor, fixture.classId, student.id);

      if (!removed.ok) throw new Error(removed.error.message);

      const inactive = await grades.getGradeSheet(actor, fixture.classId);

      expect(inactive).toMatchObject({ ok: true, data: { rosterVersion: 2, rows: [] } });

      const reactivated = await classesDataService.addStudents(actor, fixture.classId, [
        student.id,
      ]);

      if (!reactivated.ok) throw new Error(reactivated.error.message);

      const restored = await grades.getGradeSheet(actor, fixture.classId);

      expect(restored).toMatchObject({
        ok: true,
        data: {
          rosterVersion: 3,
          rows: [
            {
              studentId: student.id,
              grade: { method: "huruf", numericGrade: null, letterGrade: "B+", revision: 2 },
            },
          ],
        },
      });
    });
  });

  it("AC-OP-003.06 returns an empty sheet without an active roster and hides it from an unverified actor", async () => {
    await withRosterFixture(async (fixture, actor) => {
      const empty = await grades.getGradeSheet(actor, fixture.classId);

      const unverified = await grades.getGradeSheet(
        { ...actor, id: randomUUID() },
        fixture.classId,
      );

      expect(empty).toMatchObject({
        ok: true,
        data: { classId: fixture.classId, rosterVersion: 0, rows: [] },
      });
      expect(unverified).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    });
  });
});
