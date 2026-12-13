import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { classesDataService } from "@/server/classes";
import { studentDataService } from "@/server/master-data";
import { closeDatabase } from "@/server/db/database";
import { createQaAdministratorId } from "./master-data-fixtures";
import { createClassesRosterFixture, removeClassesRosterFixture } from "./classes-roster-fixtures";
import type { ClassesRosterFixture } from "./classes-roster-fixtures";

let administrator: Administrator | null = null;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

describe("class roster eligibility and fresh reads", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  async function withFixture(operation: (fixture: ClassesRosterFixture) => Promise<void>) {
    const actor = requireAdministrator();
    const fixture = await createClassesRosterFixture(actor);

    try {
      await operation(fixture);
    } finally {
      await removeClassesRosterFixture(actor, fixture);
    }
  }

  it("AC-KL-002.01 AC-UMUM.02 offers eligible students and rereads the committed roster", async () => {
    await withFixture(async (fixture) => {
      const actor = requireAdministrator();
      const first = fixture.eligibleStudents[0];
      const second = fixture.eligibleStudents[1];

      if (!first || !second) throw new Error("Eligible student fixture is incomplete.");

      const candidates = await studentDataService.eligibleStudents(actor, {
        programId: fixture.programId,
        cohortYear: fixture.cohortYear,
        excludedStudentIds: [],
        limit: 100,
      });

      const added = await classesDataService.addStudents(actor, fixture.classId, [
        first.id,
        second.id,
      ]);

      if (!added.ok) throw new Error(added.error.message);

      const afterAdd = await studentDataService.eligibleStudents(actor, {
        programId: fixture.programId,
        cohortYear: fixture.cohortYear,
        excludedStudentIds: added.data.students.map((student) => student.studentId),
        limit: 100,
      });

      const byNim = await studentDataService.eligibleStudents(actor, {
        programId: fixture.programId,
        cohortYear: fixture.cohortYear,
        search: first.nim,
        excludedStudentIds: [],
        limit: 100,
      });

      const byName = await studentDataService.eligibleStudents(actor, {
        programId: fixture.programId,
        cohortYear: fixture.cohortYear,
        search: "Mahasiswa Roster 2",
        excludedStudentIds: [],
        limit: 100,
      });

      const rosterAfterAdd = await classesDataService.listActiveRoster(actor, fixture.classId);

      expect(candidates).toMatchObject({
        ok: true,
        data: {
          items: expect.arrayContaining([
            expect.objectContaining({ id: first.id, status: "aktif" }),
            expect.objectContaining({ id: second.id, status: "cuti" }),
          ]),
        },
      });
      expect(candidates.ok && candidates.data.items.map((student) => student.id)).not.toContain(
        fixture.otherProgramStudentId,
      );
      expect(candidates.ok && candidates.data.items.map((student) => student.id)).not.toContain(
        fixture.otherCohortStudentId,
      );
      expect(byNim).toMatchObject({
        ok: true,
        data: { items: [expect.objectContaining({ id: first.id })] },
      });
      expect(byName).toMatchObject({
        ok: true,
        data: { items: [expect.objectContaining({ id: second.id })] },
      });
      expect(rosterAfterAdd).toMatchObject({
        ok: true,
        data: {
          students: expect.arrayContaining([
            expect.objectContaining({
              studentId: first.id,
              programName: expect.any(String),
              cohortYear: fixture.cohortYear,
              status: "aktif",
            }),
            expect.objectContaining({
              studentId: second.id,
              programName: expect.any(String),
              cohortYear: fixture.cohortYear,
              status: "cuti",
            }),
          ]),
        },
      });
      expect(afterAdd).toMatchObject({ ok: true, data: { total: 0, items: [] } });
      expect(rosterAfterAdd).toMatchObject({
        ok: true,
        data: {
          students: expect.arrayContaining([
            expect.objectContaining({ studentId: first.id }),
            expect.objectContaining({ studentId: second.id }),
          ]),
        },
      });
    });
  });
});
