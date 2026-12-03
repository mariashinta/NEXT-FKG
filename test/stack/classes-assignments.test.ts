import { eq } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { classesDataService } from "@/server/classes";
import { lecturerDataService } from "@/server/master-data";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { kelasDosen } from "@/server/db/schema";
import { createQaAdministratorId } from "./master-data-fixtures";
import {
  createClassesAssignmentFixture,
  removeClassesAssignmentFixture,
} from "./classes-assignments-fixtures";
import type { ClassesAssignmentFixture } from "./classes-assignments-fixtures";

let administrator: Administrator | null = null;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

function lecturerId(fixture: ClassesAssignmentFixture, index: number): string {
  const lecturer = fixture.lecturers[index];

  if (!lecturer) throw new Error("Lecturer fixture must exist.");

  return lecturer.id;
}

async function createAssignedClass(fixture: ClassesAssignmentFixture): Promise<string> {
  const result = await classesDataService.createClass(requireAdministrator(), {
    semesterId: fixture.classInfo.activeSemesterId,
    programId: fixture.classInfo.programId,
    courseId: fixture.classInfo.courseId,
    cohortYear: 2026,
  });

  if (!result.ok) throw new Error("Class fixture must be created.");

  return result.data.id;
}

describe("class lecturer assignment service", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-KL-003.01 stores one PJMK and replaces it with the selected active lecturer", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesAssignmentFixture(actor);
    const classIds: string[] = [];

    try {
      const classId = await createAssignedClass(fixture);
      classIds.push(classId);

      const first = await classesDataService.setPjmk(actor, classId, lecturerId(fixture, 0));
      const replaced = await classesDataService.setPjmk(actor, classId, lecturerId(fixture, 1));

      const rows = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction.select().from(kelasDosen).where(eq(kelasDosen.kelasId, classId)),
      );

      expect(first).toMatchObject({
        ok: true,
        data: { pjmk: { lecturer: { id: lecturerId(fixture, 0) } }, lecturers: [] },
      });
      expect(replaced).toMatchObject({
        ok: true,
        data: { pjmk: { lecturer: { id: lecturerId(fixture, 1) } }, lecturers: [] },
      });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ dosenId: lecturerId(fixture, 1), peran: "pjmk" });
    } finally {
      await removeClassesAssignmentFixture(actor, fixture, classIds);
    }
  });

  it("AC-KL-003.02 filters eligible lecturers and adds the selected active team", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesAssignmentFixture(actor);
    const classIds: string[] = [];

    try {
      const classId = await createAssignedClass(fixture);
      classIds.push(classId);

      const choices = await lecturerDataService.eligibleLecturers(actor, {
        department: "Konservasi Gigi",
      });

      if (!choices.ok) throw new Error("Eligible lecturer choices must be returned.");

      expect(choices.data.items.map(({ id }) => id)).toEqual(
        expect.arrayContaining([lecturerId(fixture, 0), lecturerId(fixture, 1)]),
      );
      expect(choices.data.items.map(({ id }) => id)).not.toContain(lecturerId(fixture, 3));
      expect(choices.data.items.map(({ id }) => id)).not.toContain(lecturerId(fixture, 2));

      const selectedIds = [lecturerId(fixture, 0), lecturerId(fixture, 1)];
      const selected = choices.data.items.filter(({ id }) => selectedIds.includes(id));

      const result = await classesDataService.addLecturers(
        actor,
        classId,
        selected.map(({ id }) => id),
      );

      expect(result).toMatchObject({
        ok: true,
        data: {
          lecturers: [
            { lecturer: { id: lecturerId(fixture, 0) } },
            { lecturer: { id: lecturerId(fixture, 1) } },
          ],
        },
      });
    } finally {
      await removeClassesAssignmentFixture(actor, fixture, classIds);
    }
  });

  it("AC-KL-003.03 removes only the chosen Pengampu after commit", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesAssignmentFixture(actor);
    const classIds: string[] = [];

    try {
      const classId = await createAssignedClass(fixture);
      classIds.push(classId);

      const added = await classesDataService.addLecturers(actor, classId, [
        lecturerId(fixture, 1),
        lecturerId(fixture, 2),
      ]);

      if (!added.ok) throw new Error("Lecturer assignments must be saved.");

      const selected = added.data.lecturers.find(
        ({ lecturer }) => lecturer.id === lecturerId(fixture, 1),
      );

      if (!selected) throw new Error("Selected Pengampu assignment must be returned.");

      const removed = await classesDataService.removeAssignment(
        actor,
        classId,
        selected.assignmentId,
      );

      const rows = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction.select().from(kelasDosen).where(eq(kelasDosen.kelasId, classId)),
      );

      expect(removed).toMatchObject({
        ok: true,
        data: { lecturers: [{ lecturer: { id: lecturerId(fixture, 2) } }] },
      });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ dosenId: lecturerId(fixture, 2), peran: "pengampu" });
    } finally {
      await removeClassesAssignmentFixture(actor, fixture, classIds);
    }
  });

  it("AC-KL-003.04 uses Pengampu as the only exam team role", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesAssignmentFixture(actor);
    const classIds: string[] = [];

    try {
      const classId = await createAssignedClass(fixture);
      classIds.push(classId);

      const pjmk = await classesDataService.setPjmk(actor, classId, lecturerId(fixture, 0));
      const team = await classesDataService.addLecturers(actor, classId, [lecturerId(fixture, 1)]);

      const roles = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction.execute<{ role: string }>(sql`
          SELECT unnest(enum_range(NULL::academic.peran_dosen_kelas))::text AS role
        `),
      );

      expect(pjmk.ok).toBe(true);
      expect(team).toMatchObject({
        ok: true,
        data: {
          pjmk: { lecturer: { id: lecturerId(fixture, 0) } },
          lecturers: [{ lecturer: { id: lecturerId(fixture, 1) } }],
        },
      });
      expect(roles.map(({ role }) => role).sort()).toEqual(["pengampu", "pjmk"]);

      expect(team.ok && "examiners" in team.data).toBe(false);
    } finally {
      await removeClassesAssignmentFixture(actor, fixture, classIds);
    }
  });

  it("AC-KL-003.05 rereads the latest assignment context after each commit", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesAssignmentFixture(actor);
    const classIds: string[] = [];

    try {
      const classId = await createAssignedClass(fixture);
      classIds.push(classId);

      await classesDataService.setPjmk(actor, classId, lecturerId(fixture, 0));

      const added = await classesDataService.addLecturers(actor, classId, [
        lecturerId(fixture, 1),
        lecturerId(fixture, 2),
      ]);

      if (!added.ok) throw new Error("Lecturer assignments must be saved.");

      const selected = added.data.lecturers.find(
        ({ lecturer }) => lecturer.id === lecturerId(fixture, 1),
      );

      if (!selected) throw new Error("Selected Pengampu assignment must be returned.");

      const removed = await classesDataService.removeAssignment(
        actor,
        classId,
        selected.assignmentId,
      );

      const latest = await classesDataService.getClassContext(actor, classId);

      expect(removed).toMatchObject({
        ok: true,
        data: {
          pjmk: { lecturer: { id: lecturerId(fixture, 0) } },
          lecturers: [{ lecturer: { id: lecturerId(fixture, 2) } }],
        },
      });
      expect(latest).toMatchObject({
        ok: true,
        data: {
          pjmk: { lecturer: { id: lecturerId(fixture, 0) } },
          lecturers: [{ lecturer: { id: lecturerId(fixture, 2) } }],
        },
      });
    } finally {
      await removeClassesAssignmentFixture(actor, fixture, classIds);
    }
  });
});
