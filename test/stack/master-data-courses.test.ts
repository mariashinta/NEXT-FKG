import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { courseDataService, semesterDataService } from "@/server/master-data";
import { createCourseFixture, removeCourseFixture } from "./master-data-course-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator | null = null;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

describe("Mata Kuliah service", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    administrator = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!administrator) throw new Error("The QA user must have an Administrator profile.");
  });

  afterAll(async () => closeDatabase());

  it("AC-MD-003.01 creates a course without SKS and lists it for class creation", async () => {
    const fixture = await createCourseFixture(requireAdministrator());
    const courseCode = `MKNEW-${randomUUID().slice(0, 8)}`;

    try {
      const created = await courseDataService.create(requireAdministrator(), {
        code: courseCode,
        name: "Metode Penelitian Uji",
        programId: fixture.programId,
      });

      expect(created).toMatchObject({
        ok: true,
        data: {
          code: courseCode,
          name: "Metode Penelitian Uji",
          programId: fixture.programId,
        },
      });

      if (!created.ok) return;

      const listed = await courseDataService.list(requireAdministrator(), {
        programId: fixture.programId,
        search: created.data.code,
      });

      const options = await courseDataService.classCreationOptions(requireAdministrator(), {
        programId: fixture.programId,
      });

      expect(created.data).not.toHaveProperty("sks");
      expect(listed).toMatchObject({
        ok: true,
        data: { items: [expect.objectContaining({ id: created.data.id })], total: 1 },
      });
      expect(options).toMatchObject({
        ok: true,
        data: {
          courses: expect.arrayContaining([expect.objectContaining({ id: created.data.id })]),
        },
      });

      if (!options.ok) return;

      expect(options.data.courses.every((course) => course.programId === fixture.programId)).toBe(
        true,
      );
    } finally {
      await removeCourseFixture(requireAdministrator(), fixture);
    }
  });

  it("AC-MD-003.02 rejects duplicate codes and invalid program relations", async () => {
    const fixture = await createCourseFixture(requireAdministrator());

    try {
      const duplicate = await courseDataService.create(requireAdministrator(), {
        code: fixture.courseCode,
        name: "Kode Duplikat",
        programId: fixture.programId,
      });

      const duplicateUpdate = await courseDataService.update(
        requireAdministrator(),
        fixture.otherCourseId,
        { code: fixture.courseCode },
      );

      const invalidProgram = await courseDataService.create(requireAdministrator(), {
        code: `MKBAD-${randomUUID().slice(0, 8)}`,
        name: "Prodi Tidak Ada",
        programId: randomUUID(),
      });

      expect(duplicate).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
      expect(duplicateUpdate).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
      expect(invalidProgram).toMatchObject({
        ok: false,
        error: { code: "VALIDATION_ERROR", message: "Periksa kembali data mata kuliah." },
      });
    } finally {
      await removeCourseFixture(requireAdministrator(), fixture);
    }
  });

  it("AC-MD-003.03 updates detail and list while preserving class program consistency", async () => {
    const fixture = await createCourseFixture(requireAdministrator());

    try {
      const updated = await courseDataService.update(requireAdministrator(), fixture.courseId, {
        code: `MKUPD-${randomUUID().slice(0, 8)}`,
        name: "Nama Mata Kuliah Terbaru",
      });

      const detail = await courseDataService.get(requireAdministrator(), fixture.courseId);

      const listed = await courseDataService.list(requireAdministrator(), {
        search: "Nama Mata Kuliah Terbaru",
      });

      const mismatchedProgram = await courseDataService.update(
        requireAdministrator(),
        fixture.courseId,
        { programId: fixture.otherProgramId },
      );

      expect(updated).toMatchObject({
        ok: true,
        data: { id: fixture.courseId, name: "Nama Mata Kuliah Terbaru" },
      });
      expect(detail).toMatchObject({
        ok: true,
        data: { id: fixture.courseId, name: "Nama Mata Kuliah Terbaru" },
      });
      expect(listed).toMatchObject({
        ok: true,
        data: { items: [expect.objectContaining({ id: fixture.courseId })], total: 1 },
      });
      expect(mismatchedProgram).toMatchObject({
        ok: false,
        error: { code: "MASTER_IN_USE" },
      });
    } finally {
      await removeCourseFixture(requireAdministrator(), fixture);
    }
  });

  it("AC-MD-003.04 refuses removal while a class still references the course", async () => {
    const fixture = await createCourseFixture(requireAdministrator());

    try {
      const removed = await courseDataService.remove(requireAdministrator(), fixture.courseId);

      const counts = await withIdentityRlsContext(requireAdministrator().id, (transaction) =>
        transaction.execute<{ course_count: number; class_count: number }>(sql`
          SELECT
            (SELECT count(*)::int FROM academic.mata_kuliah WHERE id = ${fixture.courseId}) AS course_count,
            (SELECT count(*)::int FROM academic.kelas WHERE id = ${fixture.classId}) AS class_count
        `),
      );

      expect(removed).toMatchObject({ ok: false, error: { code: "MASTER_IN_USE" } });
      expect(counts[0]).toEqual({ course_count: 1, class_count: 1 });
    } finally {
      await removeCourseFixture(requireAdministrator(), fixture);
    }
  });

  it("AC-MD-002.02 exposes activated semesters and only courses for the selected program", async () => {
    const fixture = await createCourseFixture(requireAdministrator());

    try {
      const activated = await semesterDataService.setSemesterActive(
        requireAdministrator(),
        fixture.firstSemesterId,
        true,
      );

      const options = await courseDataService.classCreationOptions(requireAdministrator(), {
        programId: fixture.programId,
      });

      const withoutProgram = await courseDataService.classCreationOptions(requireAdministrator());

      const missingProgram = await courseDataService.classCreationOptions(requireAdministrator(), {
        programId: randomUUID(),
      });

      expect(activated).toMatchObject({
        ok: true,
        data: { id: fixture.firstSemesterId, active: true },
      });
      expect(options).toMatchObject({
        ok: true,
        data: {
          semesters: expect.arrayContaining([
            expect.objectContaining({ id: fixture.firstSemesterId, active: true }),
          ]),
          courses: expect.arrayContaining([expect.objectContaining({ id: fixture.courseId })]),
        },
      });

      expect(withoutProgram).toMatchObject({ ok: true, data: { courses: [] } });

      expect(missingProgram).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

      if (!options.ok) return;

      expect(
        options.data.semesters.some((semester) => semester.id === fixture.secondSemesterId),
      ).toBe(false);
      expect(options.data.courses.some((course) => course.id === fixture.otherCourseId)).toBe(
        false,
      );
    } finally {
      await removeCourseFixture(requireAdministrator(), fixture);
    }
  });
});
