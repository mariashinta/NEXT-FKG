import { describe, expect, it } from "vitest";
import { createIdentityService, MemoryIdentityRepository } from "@/modules/identity";
import { createClassesService } from "./service";
import { MemoryClassesRepository } from "./memory-repository";
import { classRecordMock } from "./mocks";
import type { ClassRecord } from "./types";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) throw new Error("Administrator fixture must be available.");

const administrator = actorResult.data;
const programId = "68cc047d-0864-4207-a41b-1674139a1fac";
const otherProgramId = "b4ab0a6d-e996-4f50-8751-ff7af0a8df02";
const semesterId = "dd776cbf-e06d-40e7-ac8c-a2a68fde92b0";
const otherSemesterId = "21111111-1111-4111-8111-111111111111";
const courseId = "aa344fb4-90e4-45c8-b458-70366c8e9182";
const otherCourseId = "51938afd-1f67-46ad-94ac-6643395d8841";
const firstClassId = "00000000-0000-4000-8000-000000000001";
const secondClassId = "00000000-0000-4000-8000-000000000002";
const unrelatedProgramClassId = "00000000-0000-4000-8000-000000000003";
const unrelatedSemesterClassId = "00000000-0000-4000-8000-000000000004";

function seededClass(id: string, changes: Partial<ClassRecord> = {}): ClassRecord {
  return {
    ...classRecordMock,
    id,
    semesterId,
    programId,
    courseId,
    name: "S2 - MIKG - 2026",
    ...changes,
  };
}

function createReadService() {
  return createClassesService(
    new MemoryClassesRepository({
      programs: [
        { id: programId, code: "S2-MIKG", name: "Magister Ilmu Kedokteran Gigi", level: "S2" },
        { id: otherProgramId, code: "PPDGS-KONS", name: "Konservasi Gigi", level: "PPDGS" },
      ],
      semesters: [
        { id: semesterId, startYear: 2026, endYear: 2027, term: "Ganjil", active: true },
        { id: otherSemesterId, startYear: 2027, endYear: 2028, term: "Genap", active: true },
      ],
      courses: [
        { id: courseId, programId, code: "MIKG601", name: "Metodologi Penelitian" },
        { id: otherCourseId, programId: otherProgramId, code: "KONS601", name: "Endodontik" },
      ],
      classes: [
        seededClass(firstClassId),
        seededClass(secondClassId),
        seededClass(unrelatedProgramClassId, {
          programId: otherProgramId,
          courseId: otherCourseId,
        }),
        seededClass(unrelatedSemesterClassId, { semesterId: otherSemesterId }),
      ],
      assignments: [
        {
          classId: firstClassId,
          assignmentId: "30000000-0000-4000-8000-000000000001",
          role: "pjmk",
          lecturer: {
            id: "40000000-0000-4000-8000-000000000001",
            nip: "19800001",
            name: "Dosen PJMK",
            department: "Konservasi",
          },
        },
        {
          classId: firstClassId,
          assignmentId: "30000000-0000-4000-8000-000000000003",
          role: "pengampu",
          lecturer: {
            id: "40000000-0000-4000-8000-000000000003",
            nip: "19800003",
            name: "Dosen Pengampu B",
            department: "Konservasi",
          },
        },
        {
          classId: firstClassId,
          assignmentId: "30000000-0000-4000-8000-000000000002",
          role: "pengampu",
          lecturer: {
            id: "40000000-0000-4000-8000-000000000002",
            nip: "19800002",
            name: "Dosen Pengampu A",
            department: "Konservasi",
          },
        },
      ],
      rosterMemberships: [
        { classId: firstClassId, studentId: "50000000-0000-4000-8000-000000000001", active: true },
        { classId: firstClassId, studentId: "50000000-0000-4000-8000-000000000002", active: true },
        { classId: firstClassId, studentId: "50000000-0000-4000-8000-000000000003", active: false },
      ],
    }),
  );
}

describe("class read service", () => {
  it("AC-KL-001.03 lists a newly created class and returns its empty context", async () => {
    const service = createClassesService(new MemoryClassesRepository());

    const created = await service.createClass(administrator, {
      semesterId,
      programId,
      courseId,
      cohortYear: 2026,
    });

    if (!created.ok) throw new Error("Class fixture must be created.");

    const listed = await service.listClasses(administrator);
    const context = await service.getClassContext(administrator, created.data.id);

    expect(listed).toMatchObject({
      ok: true,
      data: { total: 1, items: [expect.objectContaining({ id: created.data.id })] },
    });
    expect(context).toMatchObject({
      ok: true,
      data: {
        id: created.data.id,
        name: "S2 - MIKG - 2026",
        semester: { id: semesterId, active: true },
        program: { id: programId, code: "S2-MIKG", level: "S2" },
        course: { id: courseId, code: "MIKG601" },
        pjmk: null,
        lecturers: [],
        activeStudentCount: 0,
      },
    });
  });

  it("AC-KL-004.01 returns class identity, lecturer assignments, and active roster count", async () => {
    const result = await createReadService().listClasses(administrator, { semesterId, programId });

    expect(result).toMatchObject({ ok: true, data: { total: 2 } });

    if (!result.ok) throw new Error("Class list fixture must be returned.");

    const context = result.data.items.find(({ id }) => id === firstClassId);

    if (!context) throw new Error("Assigned class fixture must appear in the list.");

    expect(context.semester).toEqual({
      id: semesterId,
      startYear: 2026,
      endYear: 2027,
      term: "Ganjil",
      active: true,
    });
    expect(context.program).toEqual({
      id: programId,
      code: "S2-MIKG",
      name: "Magister Ilmu Kedokteran Gigi",
      level: "S2",
    });
    expect(context.course).toEqual({
      id: courseId,
      code: "MIKG601",
      name: "Metodologi Penelitian",
    });
    expect(context.pjmk).toEqual({
      assignmentId: "30000000-0000-4000-8000-000000000001",
      lecturer: {
        id: "40000000-0000-4000-8000-000000000001",
        nip: "19800001",
        name: "Dosen PJMK",
        department: "Konservasi",
      },
    });
    expect(context.lecturers.map(({ lecturer }) => lecturer.nip)).toEqual(["19800002", "19800003"]);
    expect(context.activeStudentCount).toBe(2);
  });

  it("AC-KL-004.02 applies semester and program filters with stable paginated ordering", async () => {
    const service = createReadService();

    const firstPage = await service.listClasses(administrator, {
      semesterId,
      programId,
      page: 1,
      limit: 1,
    });

    const secondPage = await service.listClasses(administrator, {
      semesterId,
      programId,
      page: 2,
      limit: 1,
    });

    expect(firstPage).toMatchObject({
      ok: true,
      data: { page: 1, limit: 1, total: 2, items: [expect.objectContaining({ id: firstClassId })] },
    });
    expect(secondPage).toMatchObject({
      ok: true,
      data: {
        page: 2,
        limit: 1,
        total: 2,
        items: [expect.objectContaining({ id: secondClassId })],
      },
    });
  });

  it("AC-KL-004.03 represents a class without a PJMK or active students explicitly", async () => {
    const result = await createReadService().getClassContext(administrator, secondClassId);

    expect(result).toMatchObject({
      ok: true,
      data: { id: secondClassId, pjmk: null, lecturers: [], activeStudentCount: 0 },
    });
  });

  it("AC-KL-004.04 returns an empty page when no classes match both filters", async () => {
    const result = await createReadService().listClasses(administrator, {
      semesterId: otherSemesterId,
      programId: otherProgramId,
      page: 3,
      limit: 5,
    });

    expect(result).toMatchObject({
      ok: true,
      data: { items: [], page: 3, limit: 5, total: 0 },
    });
  });

  it("AC-KL-004.02 refuses invalid filters with the offending fields", async () => {
    const result = await createReadService().listClasses(administrator, {
      semesterId: "bad-id",
      programId,
      page: 0,
      limit: 101,
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([
          expect.objectContaining({ field: "semesterId" }),
          expect.objectContaining({ field: "page" }),
          expect.objectContaining({ field: "limit" }),
        ]),
      },
    });
  });

  it("AC-KL-001.03 validates class IDs and reports a missing class", async () => {
    const service = createReadService();
    const invalidId = await service.getClassContext(administrator, "invalid-id");

    const missingClass = await service.getClassContext(
      administrator,
      "60000000-0000-4000-8000-000000000001",
    );

    expect(invalidId).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: [expect.objectContaining({ field: "classId" })],
      },
    });
    expect(missingClass).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND", message: expect.stringContaining("Kelas") },
    });
  });
});
