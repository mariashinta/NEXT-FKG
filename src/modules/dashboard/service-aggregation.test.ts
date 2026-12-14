import { describe, expect, it } from "vitest";
import {
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
  createArchiveService,
} from "@/modules/archive";
import { MemoryClassesRepository, classRecordMock } from "@/modules/classes";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { MemoryMasterDataRepository } from "@/modules/master-data/memory-repository";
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
  it("AC-DASH-001.01 AC-UMUM.02 aggregates counts, classes, and archive completeness across active semesters and reflects updates", async () => {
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
          name: "S2 - MIKG - 2026",
          semesterId: activeGanjilSemester.id,
          programId: programS2.id,
          courseId: courseMikg.id,
        },
        {
          ...classRecordMock,
          id: classGanjilPartial,
          name: "PPDGS - KONS - 2026",
          semesterId: activeGanjilSemester.id,
          programId: programPpdgs.id,
          courseId: courseKons.id,
        },
        {
          ...classRecordMock,
          id: classGenapPartial,
          name: "S2 - MIKG - 2025",
          semesterId: activeGenapSemester.id,
          programId: programS2.id,
          courseId: courseMikg.id,
        },
        {
          ...classRecordMock,
          id: classInactiveComplete,
          name: "S2 - MIKG - 2024",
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

    const initial = await service.getOperationalSummary(actor);

    expect(initial).toMatchObject({
      ok: true,
      data: {
        programCount: 2,
        activeClassCount: 3,
        activeStudentCount: 2,
        archive: {
          ok: true,
          data: { classCount: 3, dhkUploaded: 2, dhunUploaded: 2, completeClassCount: 1 },
        },
      },
    });

    if (!initial.ok || !initial.data.classes.ok) {
      throw new Error("Expected active class rows to be available.");
    }

    expect(initial.data.updatedAt).toEqual(expect.any(String));
    expect(initial.data.classes.data.map((row) => row.id)).toEqual([
      classGanjilPartial,
      classGenapPartial,
      classGanjilComplete,
    ]);
    expect(initial.data.classes.data[0]).toMatchObject({
      name: "PPDGS - KONS - 2026",
      courseName: "Endodontik Lanjut",
      programName: "Konservasi Gigi",
      dhk: "sudah_unggah",
      dhun: "menunggu",
    });
    expect(initial.data.classes.data[1]).toMatchObject({
      name: "S2 - MIKG - 2025",
      dhk: "menunggu",
      dhun: "sudah_unggah",
    });
    expect(initial.data.classes.data[2]).toMatchObject({
      name: "S2 - MIKG - 2026",
      dhk: "sudah_unggah",
      dhun: "sudah_unggah",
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

    const updated = await service.getOperationalSummary(actor);

    expect(updated).toMatchObject({
      ok: true,
      data: {
        programCount: 2,
        activeClassCount: 3,
        activeStudentCount: 2,
        archive: {
          ok: true,
          data: { classCount: 3, dhkUploaded: 3, dhunUploaded: 2, completeClassCount: 2 },
        },
      },
    });

    if (!updated.ok || !updated.data.classes.ok) {
      throw new Error("Expected active class rows to be available after the upload.");
    }

    expect(updated.data.classes.data[1]).toMatchObject({
      id: classGenapPartial,
      dhk: "sudah_unggah",
      dhun: "sudah_unggah",
    });
  });
});
