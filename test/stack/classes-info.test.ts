import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { kelas } from "@/server/db/schema";
import { classesDataService } from "@/server/classes";
import type { ClassInput } from "@/modules/classes";
import { createQaAdministratorId } from "./master-data-fixtures";
import { createClassesInfoFixture, removeClassesInfoFixture } from "./classes-info-fixtures";

let administrator: Administrator | null = null;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

describe("class information service", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-KL-001.01 accepts uppercase UUIDs for existing class references on create", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesInfoFixture(actor);
    const classIds: string[] = [];

    try {
      const created = await classesDataService.createClass(actor, {
        semesterId: fixture.activeSemesterId.toUpperCase(),
        programId: fixture.programId.toUpperCase(),
        courseId: fixture.courseId.toUpperCase(),
        cohortYear: 2026,
      });

      if (created.ok) classIds.push(created.data.id);

      expect(created).toMatchObject({
        ok: true,
        data: {
          semesterId: fixture.activeSemesterId,
          programId: fixture.programId,
          courseId: fixture.courseId,
        },
      });
    } finally {
      await removeClassesInfoFixture(actor, fixture, classIds);
    }
  });

  it("AC-KL-001.04 accepts uppercase UUIDs for existing class references on update", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesInfoFixture(actor);
    const classIds: string[] = [];

    try {
      const created = await classesDataService.createClass(actor, {
        semesterId: fixture.activeSemesterId,
        programId: fixture.programId,
        courseId: fixture.courseId,
        cohortYear: 2026,
      });

      if (!created.ok) throw new Error("Class fixture must be created.");

      classIds.push(created.data.id);

      const updated = await classesDataService.updateClassInfo(
        actor,
        created.data.id.toUpperCase(),
        {
          programId: fixture.programId.toUpperCase(),
          courseId: fixture.courseId.toUpperCase(),
          cohortYear: 2027,
        },
      );

      expect(updated).toMatchObject({
        ok: true,
        data: {
          id: created.data.id,
          programId: fixture.programId,
          courseId: fixture.courseId,
          cohortYear: 2027,
        },
      });
    } finally {
      await removeClassesInfoFixture(actor, fixture, classIds);
    }
  });

  it("AC-KL-001.01 saves a class with a name derived from its program and cohort", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesInfoFixture(actor);
    const classIds: string[] = [];

    try {
      const created = await classesDataService.createClass(actor, {
        semesterId: fixture.activeSemesterId,
        programId: fixture.programId,
        courseId: fixture.courseId,
        cohortYear: 2026,
      });

      if (!created.ok) throw new Error("Class fixture must be created.");
      classIds.push(created.data.id);

      expect(created).toMatchObject({
        ok: true,
        data: {
          semesterId: fixture.activeSemesterId,
          programId: fixture.programId,
          courseId: fixture.courseId,
          cohortYear: 2026,
          name: `S2 - ${fixture.suffix} - 2026`,
          rosterVersion: 0,
        },
      });

      expect(created.data).not.toHaveProperty("code");

      const [stored] = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction.select().from(kelas).where(eq(kelas.id, created.data.id)),
      );

      expect(stored).toMatchObject({
        id: created.data.id,
        namaKelas: `S2 - ${fixture.suffix} - 2026`,
        rosterVersion: 0,
      });
    } finally {
      await removeClassesInfoFixture(actor, fixture, classIds);
    }
  });

  it("AC-KL-001.02 rejects incomplete data, an inactive semester, and an unrelated course", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesInfoFixture(actor);
    const classIds: string[] = [];

    try {
      const incompleteInput: ClassInput = {
        semesterId: "",
        programId: "",
        courseId: "",
        cohortYear: 0,
      };

      const incomplete = await classesDataService.createClass(actor, incompleteInput);

      const inactiveSemester = await classesDataService.createClass(actor, {
        semesterId: fixture.inactiveSemesterId,
        programId: fixture.programId,
        courseId: fixture.courseId,
        cohortYear: 2026,
      });

      const unrelatedCourse = await classesDataService.createClass(actor, {
        semesterId: fixture.activeSemesterId,
        programId: fixture.programId,
        courseId: fixture.otherCourseId,
        cohortYear: 2026,
      });

      const missingSemester = await classesDataService.createClass(actor, {
        semesterId: randomUUID(),
        programId: fixture.programId,
        courseId: fixture.courseId,
        cohortYear: 2026,
      });

      for (const result of [incomplete, inactiveSemester, unrelatedCourse, missingSemester]) {
        if (result.ok) classIds.push(result.data.id);
      }

      expect(incomplete).toMatchObject({
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          issues: expect.arrayContaining([
            expect.objectContaining({ field: "semesterId" }),
            expect.objectContaining({ field: "programId" }),
            expect.objectContaining({ field: "courseId" }),
            expect.objectContaining({ field: "cohortYear" }),
          ]),
        },
      });
      expect(inactiveSemester).toMatchObject({
        ok: false,
        error: { code: "SEMESTER_INACTIVE", message: expect.stringContaining("aktif") },
      });
      expect(unrelatedCourse).toMatchObject({
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          issues: expect.arrayContaining([expect.objectContaining({ field: "courseId" })]),
        },
      });

      expect(missingSemester).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

      const classes = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction
          .select({ id: kelas.id })
          .from(kelas)
          .where(eq(kelas.programStudiId, fixture.programId)),
      );

      expect(classes).toHaveLength(0);
    } finally {
      await removeClassesInfoFixture(actor, fixture, classIds);
    }
  });

  it("AC-KL-001.04 keeps the class id and recalculates its name after program or cohort changes", async () => {
    const actor = requireAdministrator();
    const fixture = await createClassesInfoFixture(actor);
    const classIds: string[] = [];

    try {
      const created = await classesDataService.createClass(actor, {
        semesterId: fixture.activeSemesterId,
        programId: fixture.programId,
        courseId: fixture.courseId,
        cohortYear: 2026,
      });

      if (!created.ok) throw new Error("Class fixture must be created.");

      classIds.push(created.data.id);

      const changedYear = await classesDataService.updateClassInfo(actor, created.data.id, {
        cohortYear: 2027,
      });

      expect(changedYear).toMatchObject({
        ok: true,
        data: { id: created.data.id, cohortYear: 2027, name: `S2 - ${fixture.suffix} - 2027` },
      });

      const mismatchedProgram = await classesDataService.updateClassInfo(actor, created.data.id, {
        programId: fixture.otherProgramId,
      });

      expect(mismatchedProgram).toMatchObject({
        ok: false,
        error: { code: "VALIDATION_ERROR" },
      });

      const [unchanged] = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction.select().from(kelas).where(eq(kelas.id, created.data.id)),
      );

      expect(unchanged).toMatchObject({
        programStudiId: fixture.programId,
        mataKuliahId: fixture.courseId,
        tahunAngkatan: 2027,
        namaKelas: `S2 - ${fixture.suffix} - 2027`,
      });

      const changedProgram = await classesDataService.updateClassInfo(actor, created.data.id, {
        programId: fixture.otherProgramId,
        courseId: fixture.otherCourseId,
      });

      expect(changedProgram).toMatchObject({
        ok: true,
        data: {
          id: created.data.id,
          programId: fixture.otherProgramId,
          courseId: fixture.otherCourseId,
          cohortYear: 2027,
          name: `PPDGS - ${fixture.suffix} - 2027`,
        },
      });

      const [stored] = await withIdentityRlsContext(actor.id, (transaction) =>
        transaction.select().from(kelas).where(eq(kelas.id, created.data.id)),
      );

      expect(stored).toMatchObject({
        programStudiId: fixture.otherProgramId,
        mataKuliahId: fixture.otherCourseId,
        tahunAngkatan: 2027,
        namaKelas: `PPDGS - ${fixture.suffix} - 2027`,
      });
    } finally {
      await removeClassesInfoFixture(actor, fixture, classIds);
    }
  });
});
