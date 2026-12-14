import { describe, expect, it } from "vitest";
import { MemoryArchiveRepository } from "@/modules/archive";
import { MemoryClassesRepository, classRecordMock } from "@/modules/classes";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { MemoryMasterDataRepository } from "@/modules/master-data/memory-repository";
import {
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
    const emptyResult = await emptyService.getOperationalSummary(actor);

    expect(emptyResult).toMatchObject({
      ok: true,
      data: {
        programCount: 0,
        activeClassCount: 0,
        activeStudentCount: 0,
        classes: { ok: true, data: [] },
        archive: {
          ok: true,
          data: {
            classCount: 0,
            dhkUploaded: 0,
            dhunUploaded: 0,
            completeClassCount: 0,
          },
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

    await expect(service.getOperationalSummary(actor)).resolves.toMatchObject({
      ok: true,
      data: {
        programCount: 2,
        activeClassCount: 0,
        activeStudentCount: 1,
        classes: { ok: true, data: [] },
        archive: {
          ok: true,
          data: {
            classCount: 0,
            dhkUploaded: 0,
            dhunUploaded: 0,
            completeClassCount: 0,
          },
        },
      },
    });
  });
});
