import { describe, expect, it } from "vitest";
import { createIdentityService, MemoryIdentityRepository } from "@/modules/identity";
import { createClassesService } from "./service";
import { MemoryClassesRepository } from "./memory-repository";
import type { ClassInput } from "./types";

const programId = "68cc047d-0864-4207-a41b-1674139a1fac";
const otherProgramId = "b4ab0a6d-e996-4f50-8751-ff7af0a8df02";
const semesterId = "dd776cbf-e06d-40e7-ac8c-a2a68fde92b0";
const courseId = "aa344fb4-90e4-45c8-b458-70366c8e9182";
const otherCourseId = "51938afd-1f67-46ad-94ac-6643395d8841";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) throw new Error("Administrator fixture must be available.");

const administrator = actorResult.data;

function createService(semesterActive = true) {
  return createClassesService(
    new MemoryClassesRepository({
      programs: [
        { id: programId, code: "S2-MIKG", level: "S2" },
        { id: otherProgramId, code: "PPDGS-KONS", level: "PPDGS" },
      ],
      semesters: [{ id: semesterId, active: semesterActive }],
      courses: [
        { id: courseId, programId },
        { id: otherCourseId, programId: otherProgramId },
      ],
    }),
  );
}

const validInput: ClassInput = { semesterId, programId, courseId, cohortYear: 2026 };
const incompleteInput: ClassInput = { semesterId: "", programId: "", courseId: "", cohortYear: 0 };

describe("class information service", () => {
  it("AC-KL-001.01 creates a class with the server-generated name", async () => {
    const result = await createService().createClass(administrator, validInput);

    expect(result).toMatchObject({
      ok: true,
      data: {
        semesterId,
        programId,
        courseId,
        cohortYear: 2026,
        name: "S2 - MIKG - 2026",
        rosterVersion: 0,
      },
    });

    if (!result.ok) throw new Error("Class fixture must be created.");

    expect(result.data.id).not.toBe("");
  });

  it("AC-KL-001.02 rejects missing required class data", async () => {
    const result = await createService().createClass(administrator, incompleteInput);

    const invalidYear = await createService().createClass(administrator, {
      ...validInput,
      cohortYear: 10000,
    });

    const unrelatedCourse = await createService().createClass(administrator, {
      ...validInput,
      courseId: otherCourseId,
    });

    expect(result).toMatchObject({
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
    expect(invalidYear).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([expect.objectContaining({ field: "cohortYear" })]),
      },
    });
    expect(unrelatedCourse).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([expect.objectContaining({ field: "courseId" })]),
      },
    });
  });

  it("AC-KL-001.02 refuses to create a class in an inactive semester", async () => {
    const result = await createService(false).createClass(administrator, validInput);

    expect(result).toMatchObject({
      ok: false,
      error: { code: "SEMESTER_INACTIVE", message: expect.stringContaining("aktif") },
    });
  });

  it("AC-KL-001.02 reports a selected master that no longer exists", async () => {
    const missingSemester = await createService().createClass(administrator, {
      ...validInput,
      semesterId: "4c508eeb-97cd-4c3f-a722-bc2c89ac4bda",
    });

    const missingProgram = await createService().createClass(administrator, {
      ...validInput,
      programId: "f531e4dc-1a12-46b9-a07e-cc69263767ef",
    });

    const missingCourse = await createService().createClass(administrator, {
      ...validInput,
      courseId: "adf29dad-8968-43c0-a998-1304031bb324",
    });

    expect(missingSemester).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(missingProgram).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(missingCourse).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("AC-KL-001.03 reports incomplete class context as an internal error", async () => {
    const service = createService();
    const created = await service.createClass(administrator, validInput);

    if (!created.ok) throw new Error("Class fixture must be created.");

    const result = await service.getClassContext(administrator, created.data.id);

    expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
  });

  it("AC-KL-001.04 recalculates the name when the cohort year changes", async () => {
    const service = createService();
    const created = await service.createClass(administrator, validInput);

    if (!created.ok) throw new Error("Class fixture must be created.");

    const mismatchedProgram = await service.updateClassInfo(administrator, created.data.id, {
      programId: otherProgramId,
    });

    expect(mismatchedProgram).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR", issues: [expect.objectContaining({ field: "courseId" })] },
    });

    const updated = await service.updateClassInfo(administrator, created.data.id, {
      cohortYear: 2027,
    });

    expect(updated).toMatchObject({
      ok: true,
      data: { id: created.data.id, cohortYear: 2027, name: "S2 - MIKG - 2027" },
    });
  });

  it("AC-KL-001.04 recalculates the name when the program changes", async () => {
    const service = createService();
    const created = await service.createClass(administrator, validInput);

    if (!created.ok) throw new Error("Class fixture must be created.");

    const updated = await service.updateClassInfo(administrator, created.data.id, {
      programId: otherProgramId,
      courseId: otherCourseId,
    });

    expect(updated).toMatchObject({
      ok: true,
      data: {
        id: created.data.id,
        programId: otherProgramId,
        courseId: otherCourseId,
        name: "PPDGS - KONS - 2026",
      },
    });
  });

  it("AC-KL-001.04 rejects an empty update and reports a missing class", async () => {
    const service = createService();
    const emptyUpdate = await service.updateClassInfo(administrator, courseId, {});

    const invalidYear = await service.updateClassInfo(administrator, courseId, {
      cohortYear: 10000,
    });

    const invalidClassId = await service.updateClassInfo(administrator, "not-a-uuid", {
      cohortYear: 2027,
    });

    const missingClass = await service.updateClassInfo(administrator, courseId, {
      cohortYear: 2027,
    });

    expect(emptyUpdate).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([expect.objectContaining({ field: "changes" })]),
      },
    });

    expect(invalidYear).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([expect.objectContaining({ field: "cohortYear" })]),
      },
    });

    expect(invalidClassId).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([expect.objectContaining({ field: "classId" })]),
      },
    });

    expect(missingClass).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("maps unexpected repository failures to a safe internal error", async () => {
    const service = createClassesService({
      createClass: async () => {
        throw new Error("private repository detail");
      },
      updateClassInfo: async () => {
        throw new Error("private repository detail");
      },
      listClasses: async () => {
        throw new Error("private repository detail");
      },
      listClassPickerOptions: async () => {
        throw new Error("private repository detail");
      },
      listActiveSemesterClasses: async () => {
        throw new Error("private repository detail");
      },
      getClassContext: async () => {
        throw new Error("private repository detail");
      },
      getClassDocumentSnapshot: async () => {
        throw new Error("private repository detail");
      },
      setPjmk: async () => {
        throw new Error("private repository detail");
      },
      addLecturers: async () => {
        throw new Error("private repository detail");
      },
      removeAssignment: async () => {
        throw new Error("private repository detail");
      },
      listActiveRoster: async () => {
        throw new Error("private repository detail");
      },
      countClassesInActiveSemesters: async () => {
        throw new Error("private repository detail");
      },
      lockRosterForGradeWrite: async () => {
        throw new Error("private repository detail");
      },
      addStudents: async () => {
        throw new Error("private repository detail");
      },
      removeStudent: async () => {
        throw new Error("private repository detail");
      },
    });

    const result = await service.createClass(administrator, validInput);

    expect(result).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Data kelas belum dapat diproses. Coba lagi." },
    });
    expect(JSON.stringify(result)).not.toContain("private repository detail");
  });
});
