import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { PostgresClassesRepository } from "@/modules/classes/server";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { classesDataService } from "@/server/classes";
import { studentDataService } from "@/server/master-data";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { createQaAdministratorId, expectPostgresError } from "./master-data-fixtures";
import { createClassesRosterFixture, removeClassesRosterFixture } from "./classes-roster-fixtures";
import type { ClassesRosterFixture } from "./classes-roster-fixtures";

let administrator: Administrator | null = null;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

describe("class roster service", () => {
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

  it("SEC-04 denies a document snapshot to an identity without an Administrator profile", async () => {
    await withFixture(async (fixture) => {
      const repository = new PostgresClassesRepository();
      const nonAdminId = "00000000-0000-4000-8000-000000000099";

      await expect(
        repository.getClassDocumentSnapshot(nonAdminId, fixture.classId),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  it("AC-KL-002.01 offers students by program and cohort, excluding active members", async () => {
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
      expect(afterAdd).toMatchObject({ ok: true, data: { total: 0, items: [] } });
    });
  });

  it("AC-KL-002.02 rejects a duplicate batch atomically", async () => {
    await withFixture(async (fixture) => {
      const actor = requireAdministrator();
      const first = fixture.eligibleStudents[0];
      const second = fixture.eligibleStudents[1];

      if (!first || !second) throw new Error("Eligible student fixture is incomplete.");

      const initial = await classesDataService.addStudents(actor, fixture.classId, [first.id]);

      const duplicate = await classesDataService.addStudents(actor, fixture.classId, [
        first.id,
        second.id,
      ]);

      const current = await classesDataService.listActiveRoster(actor, fixture.classId);

      expect(initial).toMatchObject({ ok: true, data: { rosterVersion: 1 } });
      expect(duplicate).toMatchObject({
        ok: false,
        error: { code: "STUDENT_ALREADY_ENROLLED" },
      });
      expect(current).toMatchObject({
        ok: true,
        data: { rosterVersion: 1, students: [{ studentId: first.id }] },
      });
    });
  });

  it("AC-KL-002.02 returns NOT_FOUND when student deletion wins the row lock", async () => {
    await withFixture(async (fixture) => {
      const actor = requireAdministrator();
      const student = fixture.eligibleStudents[0];

      if (!student) throw new Error("Eligible student fixture is incomplete.");

      let signalDeleted = (_pid: number) => {};
      let releaseDeletion = () => {};

      const deleted = new Promise<number>((resolve) => {
        signalDeleted = resolve;
      });

      const deletionBarrier = new Promise<void>((resolve) => {
        releaseDeletion = resolve;
      });

      const deletion = withIdentityRlsContext(actor.id, async (transaction) => {
        const [backend] = await transaction.execute<{ pid: number }>(sql`
          SELECT pg_backend_pid() AS pid
        `);

        await transaction.execute(sql`DELETE FROM academic.mahasiswa WHERE id = ${student.id}`);

        if (!backend) throw new Error("Student deletion transaction has no backend PID.");

        signalDeleted(backend.pid);
        await deletionBarrier;
      });

      let adding: Promise<unknown> | undefined;

      try {
        const deletionPid = await Promise.race([
          deleted,
          deletion.then(() => {
            throw new Error("Deletion transaction completed without signaling.");
          }),
        ]);

        adding = classesDataService.addStudents(actor, fixture.classId, [student.id]);

        await withIdentityRlsContext(actor.id, async (transaction) => {
          let waiting = false;

          for (let attempt = 0; attempt < 100 && !waiting; attempt += 1) {
            const [activity] = await transaction.execute<{ waiting: boolean }>(sql`
              SELECT EXISTS (
                SELECT 1 FROM pg_stat_activity AS waiter
                WHERE ${deletionPid} = ANY(pg_blocking_pids(waiter.pid))
              ) AS waiting
            `);

            waiting = activity?.waiting ?? false;

            if (!waiting) await new Promise((resolve) => setTimeout(resolve, 10));
          }

          expect(waiting).toBe(true);
        });

        releaseDeletion();
        await deletion;

        const added = await adding;
        const roster = await classesDataService.listActiveRoster(actor, fixture.classId);

        expect(added).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
        expect(roster).toMatchObject({
          ok: true,
          data: { rosterVersion: 0, students: [] },
        });
      } finally {
        releaseDeletion();
        await deletion;

        if (adding) await adding.catch(() => undefined);
      }
    });
  });

  it("AC-KL-002.03 removes a member while preserving its membership history", async () => {
    await withFixture(async (fixture) => {
      const actor = requireAdministrator();
      const first = fixture.eligibleStudents[0];
      const second = fixture.eligibleStudents[1];

      if (!first || !second) throw new Error("Eligible student fixture is incomplete.");

      await classesDataService.addStudents(actor, fixture.classId, [first.id, second.id]);
      const removed = await classesDataService.removeStudent(actor, fixture.classId, first.id);
      const context = await classesDataService.getClassContext(actor, fixture.classId);
      const repeated = await classesDataService.removeStudent(actor, fixture.classId, first.id);

      expect(removed).toMatchObject({
        ok: true,
        data: { rosterVersion: 2, students: [{ studentId: second.id }] },
      });
      expect(context).toMatchObject({ ok: true, data: { activeStudentCount: 1 } });
      expect(repeated).toMatchObject({ ok: false, error: { code: "INVALID_TRANSITION" } });
    });
  });

  it("AC-KL-002.04 holds the class lock and returns the current roster version", async () => {
    await withFixture(async (fixture) => {
      const actor = requireAdministrator();
      const first = fixture.eligibleStudents[0];

      if (!first) throw new Error("Eligible student fixture is incomplete.");

      await classesDataService.addStudents(actor, fixture.classId, [first.id]);

      let signalLocked = () => {};
      let releaseLock = () => {};

      const locked = new Promise<void>((resolve) => {
        signalLocked = resolve;
      });

      const barrier = new Promise<void>((resolve) => {
        releaseLock = resolve;
      });

      const holder = withIdentityRlsContext(actor.id, async (transaction) => {
        const snapshot = await classesDataService.lockRosterForGradeWrite(
          actor,
          fixture.classId,
          transaction,
        );

        if (!snapshot.ok) throw new Error(snapshot.error.message);

        signalLocked();
        await barrier;

        return snapshot;
      });

      try {
        await locked;

        await withIdentityRlsContext(actor.id, (transaction) =>
          expectPostgresError(transaction, "55P03", async (savepoint) => {
            await savepoint.execute(sql`
              SELECT id FROM academic.kelas WHERE id = ${fixture.classId} FOR UPDATE NOWAIT
            `);
          }),
        );
      } finally {
        releaseLock();
      }

      const heldSnapshot = await holder;

      expect(heldSnapshot).toMatchObject({
        ok: true,
        data: { rosterVersion: 1, studentIds: [first.id] },
      });
    });
  });

  it("AC-KL-002.04 rejects use of a transaction with a different RLS actor", async () => {
    await withFixture(async (fixture) => {
      const actor = requireAdministrator();

      const result = await withIdentityRlsContext(randomUUID(), (transaction) =>
        classesDataService.lockRosterForGradeWrite(actor, fixture.classId, transaction),
      );

      expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
    });
  });
});
