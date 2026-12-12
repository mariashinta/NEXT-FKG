import { describe, expect, it } from "vitest";
import { createIdentityService, MemoryIdentityRepository } from "@/modules/identity";
import { MemoryClassesRepository } from "./memory-repository";
import { classRecordMock } from "./mocks";
import { createClassesService } from "./service";
import type { ClassRecord } from "./types";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) throw new Error("Administrator fixture must be available.");

const administrator = actorResult.data;
const semesterId = "dd776cbf-e06d-40e7-ac8c-a2a68fde92b0";
const otherSemesterId = "21111111-1111-4111-8111-111111111111";
const programId = "68cc047d-0864-4207-a41b-1674139a1fac";
const otherProgramId = "b4ab0a6d-e996-4f50-8751-ff7af0a8df02";
const courseId = "aa344fb4-90e4-45c8-b458-70366c8e9182";
const otherCourseId = "51938afd-1f67-46ad-94ac-6643395d8841";
const targetClassId = "00000000-0000-4000-8000-000000000031";

function seededClass(id: string, changes: Partial<ClassRecord> = {}): ClassRecord {
  return {
    ...classRecordMock,
    id,
    semesterId,
    programId,
    courseId,
    name: `S2 - PICKER - ${id.slice(-2)}`,
    cohortYear: 2026,
    ...changes,
  };
}

function createPickerService() {
  const classes = Array.from({ length: 30 }, (_, index) =>
    seededClass(`00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`, {
      name: `S2 - PICKER - ${String(index + 1).padStart(2, "0")}`,
    }),
  );

  classes.push(
    seededClass(targetClassId, {
      name: "ZZZ - PICKER - TARGET",
      cohortYear: 2098,
    }),
    seededClass("00000000-0000-4000-8000-000000000099", {
      name: "PPDGS - PICKER - OLD",
      semesterId: otherSemesterId,
      programId: otherProgramId,
      courseId: otherCourseId,
    }),
  );

  return createClassesService(
    new MemoryClassesRepository({
      programs: [
        { id: programId, code: "S2-PICKER", name: "Magister Picker", level: "S2" },
        { id: otherProgramId, code: "PPDGS-PICKER", name: "PPDGS Picker", level: "PPDGS" },
      ],
      semesters: [
        { id: semesterId, startYear: 2026, endYear: 2027, term: "Ganjil", active: true },
        { id: otherSemesterId, startYear: 2027, endYear: 2028, term: "Genap", active: true },
      ],
      courses: [
        { id: courseId, programId, code: "PICK601", name: "Pemilihan Kelas" },
        { id: otherCourseId, programId: otherProgramId, code: "PICK602", name: "Kelas Lain" },
      ],
      classes,
    }),
  );
}

describe("class picker read service", () => {
  it("AC-UI-001.04 searches every class in the semester before limiting the picker results", async () => {
    const service = createPickerService();

    const firstPage = await service.listClassPickerOptions(administrator, { semesterId });

    expect(firstPage).toMatchObject({
      ok: true,
      data: {
        classes: { total: 31 },
        programs: [{ id: programId, code: "S2-PICKER", name: "Magister Picker" }],
        courses: [{ id: courseId, code: "PICK601", name: "Pemilihan Kelas" }],
      },
    });

    if (!firstPage.ok) throw new Error("Picker fixture must be returned.");

    expect(firstPage.data.classes.items).toHaveLength(25);
    expect(firstPage.data.classes.items.map(({ id }) => id)).not.toContain(targetClassId);

    const byCohort = await service.listClassPickerOptions(administrator, {
      semesterId,
      query: "2098",
    });

    const byName = await service.listClassPickerOptions(administrator, {
      semesterId,
      query: "target",
    });

    expect(byCohort).toMatchObject({
      ok: true,
      data: {
        classes: {
          total: 1,
          items: [expect.objectContaining({ id: targetClassId, cohortYear: 2098 })],
        },
      },
    });
    expect(byName).toMatchObject({
      ok: true,
      data: { classes: { total: 1, items: [expect.objectContaining({ id: targetClassId })] } },
    });
  });

  it("AC-UI-001.04 derives program and course options from the selected semester and program", async () => {
    const service = createPickerService();

    const otherSemester = await service.listClassPickerOptions(administrator, {
      semesterId: otherSemesterId,
    });

    expect(otherSemester).toMatchObject({
      ok: true,
      data: {
        classes: { total: 1 },
        programs: [{ id: otherProgramId, code: "PPDGS-PICKER" }],
        courses: [{ id: otherCourseId, code: "PICK602" }],
      },
    });

    const byProgram = await service.listClassPickerOptions(administrator, {
      semesterId,
      programId,
      courseId,
      limit: 5,
    });

    expect(byProgram).toMatchObject({
      ok: true,
      data: {
        classes: { total: 31 },
        courses: [{ id: courseId }],
      },
    });
  });

  it("AC-UI-001.04 refuses picker filters with the offending fields", async () => {
    const result = await createPickerService().listClassPickerOptions(administrator, {
      semesterId: "bad-id",
      programId: "bad-program",
      courseId: "bad-course",
      query: "x".repeat(121),
      limit: 51,
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([
          expect.objectContaining({ field: "semesterId" }),
          expect.objectContaining({ field: "programId" }),
          expect.objectContaining({ field: "courseId" }),
          expect.objectContaining({ field: "query" }),
          expect.objectContaining({ field: "limit" }),
        ]),
      },
    });
  });
});
