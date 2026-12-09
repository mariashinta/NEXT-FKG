import { describe, expect, it } from "vitest";
import {
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
  createArchiveService,
} from "@/modules/archive";
import { MemoryClassesRepository, classRecordMock } from "@/modules/classes";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { MemoryMasterDataRepository } from "@/modules/master-data";
import {
  activeGanjilSemester,
  activeGenapSemester,
  courseKons,
  courseMikg,
  inactiveSemester,
  makeArchiveClass,
  makeArchiveEntry,
  makeStudent,
  programPpdgs,
  programS2,
} from "./dashboard-test-fixtures";
import { MemoryDashboardRepository } from "./memory-repository";
import { createDashboardService } from "./service";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;

describe("dashboard operational summary service", () => {
  it("AC-DASH-001.02 returns zeros for empty data and zero active metrics when only inactive semesters exist", async () => {
    const emptyService = createDashboardService(new MemoryDashboardRepository());

    await expect(emptyService.getOperationalSummary(actor)).resolves.toEqual({
      ok: true,
      data: {
        programCount: 0,
        activeClassCount: 0,
        activeStudentCount: 0,
        archive: {
          classCount: 0,
          dhkUploaded: 0,
          dhunUploaded: 0,
          completeClassCount: 0,
        },
      },
    });

    const inactiveClassId = "40000000-0000-4000-8000-000000000001";

    const masterData = new MemoryMasterDataRepository({
      programs: [programS2, programPpdgs],
      semesters: [inactiveSemester],
      students: [
        makeStudent("50000000-0000-4000-8000-000000000001", "042111001", "aktif", programS2.id),
        makeStudent("50000000-0000-4000-8000-000000000002", "042111002", "lulus", programPpdgs.id),
      ],
    });

    const classes = new MemoryClassesRepository({
      programs: [programS2],
      semesters: [inactiveSemester],
      courses: [courseMikg],
      classes: [
        {
          ...classRecordMock,
          id: inactiveClassId,
          semesterId: inactiveSemester.id,
          programId: programS2.id,
          courseId: courseMikg.id,
        },
      ],
    });

    const archive = new MemoryArchiveRepository({
      classes: [makeArchiveClass(inactiveClassId, inactiveSemester, programS2, courseMikg)],
      entries: [
        makeArchiveEntry(
          "60000000-0000-4000-8000-000000000001",
          inactiveClassId,
          "dhk",
          "2026-11-23T02:00:00Z",
        ),
      ],
    });

    const service = createDashboardService(
      new MemoryDashboardRepository({ masterData, classes, archive }),
    );

    await expect(service.getOperationalSummary(actor)).resolves.toEqual({
      ok: true,
      data: {
        programCount: 2,
        activeClassCount: 0,
        activeStudentCount: 1,
        archive: {
          classCount: 0,
          dhkUploaded: 0,
          dhunUploaded: 0,
          completeClassCount: 0,
        },
      },
    });
  });

  it("AC-DASH-001.01 AC-UMUM.02 aggregates counts and archive completeness across two active semesters and reflects updates", async () => {
    const classGanjilComplete = "40000000-0000-4000-8000-000000000011";
    const classGanjilPartial = "40000000-0000-4000-8000-000000000012";
    const classGenapPartial = "40000000-0000-4000-8000-000000000013";
    const classInactiveComplete = "40000000-0000-4000-8000-000000000014";

    const masterData = new MemoryMasterDataRepository({
      programs: [programS2, programPpdgs],
      semesters: [activeGanjilSemester, activeGenapSemester, inactiveSemester],
      students: [
        makeStudent("50000000-0000-4000-8000-000000000011", "042111011", "aktif", programS2.id),
        makeStudent("50000000-0000-4000-8000-000000000012", "042111012", "aktif", programPpdgs.id),
        makeStudent("50000000-0000-4000-8000-000000000013", "042111013", "cuti", programS2.id),
      ],
    });

    const classes = new MemoryClassesRepository({
      programs: [programS2, programPpdgs],
      semesters: [activeGanjilSemester, activeGenapSemester, inactiveSemester],
      courses: [courseMikg, courseKons],
      classes: [
        {
          ...classRecordMock,
          id: classGanjilComplete,
          semesterId: activeGanjilSemester.id,
          programId: programS2.id,
          courseId: courseMikg.id,
        },
        {
          ...classRecordMock,
          id: classGanjilPartial,
          semesterId: activeGanjilSemester.id,
          programId: programPpdgs.id,
          courseId: courseKons.id,
        },
        {
          ...classRecordMock,
          id: classGenapPartial,
          semesterId: activeGenapSemester.id,
          programId: programS2.id,
          courseId: courseMikg.id,
        },
        {
          ...classRecordMock,
          id: classInactiveComplete,
          semesterId: inactiveSemester.id,
          programId: programPpdgs.id,
          courseId: courseKons.id,
        },
      ],
    });

    const archive = new MemoryArchiveRepository({
      objectStore: new MemoryArchiveObjectStore(),
      classes: [
        makeArchiveClass(classGanjilComplete, activeGanjilSemester, programS2, courseMikg),
        makeArchiveClass(classGanjilPartial, activeGanjilSemester, programPpdgs, courseKons),
        makeArchiveClass(classGenapPartial, activeGenapSemester, programS2, courseMikg),
        makeArchiveClass(classInactiveComplete, inactiveSemester, programPpdgs, courseKons),
      ],
      entries: [
        makeArchiveEntry(
          "60000000-0000-4000-8000-000000000011",
          classGanjilComplete,
          "dhk",
          "2026-12-01T08:00:00Z",
        ),
        makeArchiveEntry(
          "60000000-0000-4000-8000-000000000012",
          classGanjilComplete,
          "dhk",
          "2026-12-02T08:00:00Z",
        ),
        makeArchiveEntry(
          "60000000-0000-4000-8000-000000000013",
          classGanjilComplete,
          "dhun",
          "2026-12-03T08:00:00Z",
        ),
        makeArchiveEntry(
          "60000000-0000-4000-8000-000000000014",
          classGanjilPartial,
          "dhk",
          "2026-12-04T08:00:00Z",
        ),
        makeArchiveEntry(
          "60000000-0000-4000-8000-000000000015",
          classGenapPartial,
          "dhun",
          "2026-12-05T08:00:00Z",
        ),
        makeArchiveEntry(
          "60000000-0000-4000-8000-000000000016",
          classInactiveComplete,
          "dhk",
          "2026-12-05T08:00:00Z",
        ),
        makeArchiveEntry(
          "60000000-0000-4000-8000-000000000017",
          classInactiveComplete,
          "dhun",
          "2026-12-05T08:00:00Z",
        ),
      ],
    });

    const service = createDashboardService(
      new MemoryDashboardRepository({ masterData, classes, archive }),
    );

    await expect(service.getOperationalSummary(actor)).resolves.toEqual({
      ok: true,
      data: {
        programCount: 2,
        activeClassCount: 3,
        activeStudentCount: 2,
        archive: {
          classCount: 3,
          dhkUploaded: 2,
          dhunUploaded: 2,
          completeClassCount: 1,
        },
      },
    });

    const uploadResult = await createArchiveService(archive).upload(actor, {
      classId: classGenapPartial,
      kind: "dhk",
      requestId: "70000000-0000-4000-8000-000000000001",
      file: new File([new TextEncoder().encode("%PDF-1.4")], "DHK_Genap.pdf", {
        type: "application/pdf",
      }),
    });

    expect(uploadResult).toMatchObject({ ok: true, data: { status: "completed" } });

    await expect(service.getOperationalSummary(actor)).resolves.toEqual({
      ok: true,
      data: {
        programCount: 2,
        activeClassCount: 3,
        activeStudentCount: 2,
        archive: {
          classCount: 3,
          dhkUploaded: 3,
          dhunUploaded: 2,
          completeClassCount: 2,
        },
      },
    });
  });
});
