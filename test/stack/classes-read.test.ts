import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { PostgresClassesRepository } from "@/modules/classes/server";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { closeDatabase } from "@/server/db/database";
import { classesDataService } from "@/server/classes";
import { createQaAdministratorId } from "./master-data-fixtures";
import {
  addClassSummaryRows,
  createClassesReadFixture,
  removeClassesReadFixture,
} from "./classes-read-fixtures";

let administrator: Administrator | null = null;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

async function createClass(
  fixture: Awaited<ReturnType<typeof createClassesReadFixture>>,
  semesterId = fixture.semesterId,
  programId = fixture.programId,
  courseId = fixture.courseId,
) {
  const result = await classesDataService.createClass(requireAdministrator(), {
    semesterId,
    programId,
    courseId,
    cohortYear: 2026,
  });

  if (!result.ok) throw new Error("Class fixture must be created.");

  fixture.classIds.push(result.data.id);

  return result.data;
}

describe("class list and context service", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("SEC-04 denies a document snapshot to an identity without an Administrator profile", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesReadFixture(actor);

    try {
      const created = await createClass(fixture);
      const repository = new PostgresClassesRepository();
      const nonAdminId = "00000000-0000-4000-8000-000000000099";

      await expect(
        repository.getClassDocumentSnapshot(nonAdminId, created.id),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    } finally {
      await removeClassesReadFixture(actor, fixture);
    }
  });

  it("AC-KL-001.03 lists a newly created class and returns its context", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesReadFixture(actor);

    try {
      const created = await createClass(fixture);

      const listed = await classesDataService.listClasses(actor, {
        semesterId: fixture.semesterId,
        programId: fixture.programId,
      });

      const context = await classesDataService.getClassContext(actor, created.id);

      expect(listed).toMatchObject({
        ok: true,
        data: {
          total: 1,
          items: [expect.objectContaining({ id: created.id, name: created.name })],
        },
      });
      expect(context).toMatchObject({
        ok: true,
        data: {
          id: created.id,
          semester: { id: fixture.semesterId, active: true },
          program: { id: fixture.programId, level: "S2" },
          course: { id: fixture.courseId },
          pjmk: null,
          lecturers: [],
          activeStudentCount: 0,
        },
      });
    } finally {
      await removeClassesReadFixture(actor, fixture);
    }
  });

  it("AC-KL-004.01 includes assignments and only active roster members", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesReadFixture(actor);

    try {
      const created = await createClass(fixture);

      await addClassSummaryRows(actor, fixture, created.id);

      const result = await classesDataService.listClasses(actor, {
        semesterId: fixture.semesterId,
        programId: fixture.programId,
      });

      if (!result.ok) throw new Error("Class context fixture must be returned.");

      const context = result.data.items[0];

      if (!context) throw new Error("Class context fixture must be returned.");

      expect(context).toMatchObject({
        id: created.id,
        pjmk: { lecturer: { nip: expect.stringMatching(/^198/) } },
        activeStudentCount: 2,
      });

      expect(context.lecturers.map(({ lecturer }) => lecturer.id)).toEqual(
        fixture.lecturerIds.slice(1),
      );
    } finally {
      await removeClassesReadFixture(actor, fixture);
    }
  });

  it("AC-KL-004.02 combines filters, orders ties by ID, and paginates the same result", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesReadFixture(actor);

    try {
      const first = await createClass(fixture);
      const second = await createClass(fixture);
      const anotherSemester = await createClass(fixture, fixture.otherSemesterId);

      const anotherProgram = await createClass(
        fixture,
        fixture.semesterId,
        fixture.otherProgramId,
        fixture.otherCourseId,
      );

      await addClassSummaryRows(actor, fixture, first.id);

      const complete = await classesDataService.listClasses(actor, {
        semesterId: fixture.semesterId,
        programId: fixture.programId,
        limit: 10,
      });

      const firstPage = await classesDataService.listClasses(actor, {
        semesterId: fixture.semesterId,
        programId: fixture.programId,
        page: 1,
        limit: 1,
      });

      const secondPage = await classesDataService.listClasses(actor, {
        semesterId: fixture.semesterId,
        programId: fixture.programId,
        page: 2,
        limit: 1,
      });

      if (!complete.ok || !firstPage.ok || !secondPage.ok) {
        throw new Error("Filtered class pages must be returned.");
      }

      const orderedIds = complete.data.items.map(({ id }) => id);

      expect(orderedIds).toHaveLength(2);
      expect(new Set(orderedIds)).toEqual(new Set([first.id, second.id]));
      expect(orderedIds).toEqual([...orderedIds].sort());
      expect(firstPage.data).toMatchObject({ total: 2, page: 1, limit: 1 });
      expect(secondPage.data).toMatchObject({ total: 2, page: 2, limit: 1 });
      expect(firstPage.data.items.map(({ id }) => id)).toEqual([orderedIds[0]]);
      expect(secondPage.data.items.map(({ id }) => id)).toEqual([orderedIds[1]]);
      expect(complete.data.items.find(({ id }) => id === first.id)?.activeStudentCount).toBe(2);
      expect(complete.data.items.find(({ id }) => id === first.id)?.pjmk?.lecturer.nip).toMatch(
        /^198/,
      );
      expect(orderedIds).not.toContain(anotherSemester.id);
      expect(orderedIds).not.toContain(anotherProgram.id);
    } finally {
      await removeClassesReadFixture(actor, fixture);
    }
  });

  it("AC-KL-004.03 and AC-KL-004.04 preserve empty and no-match states", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesReadFixture(actor);

    try {
      const created = await createClass(fixture);
      const emptyContext = await classesDataService.getClassContext(actor, created.id);

      const noMatches = await classesDataService.listClasses(actor, {
        semesterId: fixture.otherSemesterId,
        programId: fixture.otherProgramId,
        page: 2,
        limit: 5,
      });

      expect(emptyContext).toMatchObject({
        ok: true,
        data: { pjmk: null, lecturers: [], activeStudentCount: 0 },
      });
      expect(noMatches).toMatchObject({
        ok: true,
        data: { items: [], page: 2, limit: 5, total: 0 },
      });
    } finally {
      await removeClassesReadFixture(actor, fixture);
    }
  });
});
