import { describe, expect, it } from "vitest";
import { MemoryArchiveRepository, createArchiveSummaryService } from "@/modules/archive";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import {
  activeSemesterId,
  completeClassId,
  inactiveSemesterId,
  partialClassId,
  programS2Id,
  summaryProgramsFixture,
  summaryRowsFixture,
  summarySemestersFixture,
} from "./archive-summary-test-fixtures";
import { loadArchiveSummaryPageData } from "./archive-summary-loader";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Expected test administrator fixture to be valid.");
}

const actor = actorResult.data;

const seededRepository = new MemoryArchiveRepository({
  classes: [
    {
      id: completeClassId,
      name: summaryRowsFixture[0].className,
      semester: summaryRowsFixture[0].semester,
      program: summaryRowsFixture[0].program,
      course: summaryRowsFixture[0].course,
    },
    {
      id: partialClassId,
      name: summaryRowsFixture[1].className,
      semester: summaryRowsFixture[1].semester,
      program: summaryRowsFixture[1].program,
      course: summaryRowsFixture[1].course,
    },
  ],
  entries: [
    {
      id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1",
      classId: completeClassId,
      kind: "dhk",
      fileName: "dhk.pdf",
      fileSize: 1024,
      fileType: "application/pdf",
      objectKey: `classes/${completeClassId}/dhk-1.pdf`,
      uploadedBy: actor.id,
      createdAt: "2026-12-09T04:00:00Z",
    },
    {
      id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2",
      classId: completeClassId,
      kind: "dhun",
      fileName: "dhun.pdf",
      fileSize: 1024,
      fileType: "application/pdf",
      objectKey: `classes/${completeClassId}/dhun-1.pdf`,
      uploadedBy: actor.id,
      createdAt: "2026-12-09T04:30:00Z",
    },
    {
      id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3",
      classId: partialClassId,
      kind: "dhk",
      fileName: "dhk-old.pdf",
      fileSize: 1024,
      fileType: "application/pdf",
      objectKey: `classes/${partialClassId}/dhk-1.pdf`,
      uploadedBy: actor.id,
      createdAt: "2026-12-08T10:15:00Z",
    },
  ],
});

describe("Archive summary page loader", () => {
  it("AC-AR-005.01 loads scoped archive rows, completeness, and filter options from one snapshot", async () => {
    const summaryService = createArchiveSummaryService(seededRepository);

    const data = await loadArchiveSummaryPageData(
      actor,
      { semesterId: activeSemesterId, programId: programS2Id },
      {
        summaryService,
        listSemesters: async () => success(summarySemestersFixture),
        listPrograms: async () => success(summaryProgramsFixture),
      },
    );

    expect(data.loadError).toBeNull();
    expect(data.optionsError).toBeNull();
    expect(data.filters).toEqual({ semesterId: activeSemesterId, programId: programS2Id });
    expect(data.semesters).toEqual(summarySemestersFixture);
    expect(data.programs).toEqual(summaryProgramsFixture);
    expect(data.rows).toHaveLength(1);
    expect(data.rows[0]).toMatchObject({
      classId: completeClassId,
      dhk: "sudah_unggah",
      dhun: "sudah_unggah",
      completedKinds: 2,
      lastChangedAt: "2026-12-09T04:30:00Z",
    });
    expect(data.completeness).toEqual({
      classCount: data.rows.length,
      dhkUploaded: data.rows.filter((row) => row.dhk === "sudah_unggah").length,
      dhunUploaded: data.rows.filter((row) => row.dhun === "sudah_unggah").length,
      completeClassCount: data.rows.filter((row) => row.completedKinds === 2).length,
    });
    expect(data.completeness).toEqual({
      classCount: 1,
      dhkUploaded: 1,
      dhunUploaded: 1,
      completeClassCount: 1,
    });
  });

  it("AC-AR-005.05 surfaces invalid duplicate query filters and filter option errors cleanly", async () => {
    const summaryService = createArchiveSummaryService(seededRepository);

    const data = await loadArchiveSummaryPageData(
      actor,
      { semesterId: [inactiveSemesterId, activeSemesterId], programId: "" },
      {
        summaryService,
        listSemesters: async () =>
          failure("DEPENDENCY_UNAVAILABLE", "Daftar semester belum dapat dimuat."),
        listPrograms: async () => success(summaryProgramsFixture),
      },
    );

    expect(data.filters).toEqual({ semesterId: `${inactiveSemesterId},${activeSemesterId}` });
    expect(data.loadError).toBe("Cakupan filter arsip tidak sah.");
    expect(data.optionsError).toBe("Daftar semester belum dapat dimuat.");
    expect(data.semesters).toEqual([]);
    expect(data.programs).toEqual(summaryProgramsFixture);
    expect(data.rows).toEqual([]);
  });

  it("AC-UI-001.11 filters loaded rows by search and status, recomputes completeness, and ignores invalid view status", async () => {
    const summaryService = createArchiveSummaryService(seededRepository);

    const filtered = await loadArchiveSummaryPageData(
      actor,
      { search: "biostatistika", status: "dhun-pending" },
      {
        summaryService,
        listSemesters: async () => success(summarySemestersFixture),
        listPrograms: async () => success(summaryProgramsFixture),
      },
    );

    expect(filtered.loadError).toBeNull();
    expect(filtered.filters).toEqual({ search: "biostatistika", status: "dhun-pending" });
    expect(filtered.rows.map((row) => row.classId)).toEqual([partialClassId]);
    expect(filtered.completeness).toEqual({
      classCount: 1,
      dhkUploaded: 1,
      dhunUploaded: 0,
      completeClassCount: 0,
    });

    const invalidView = await loadArchiveSummaryPageData(
      actor,
      { status: "not-a-valid-status" },
      {
        summaryService,
        listSemesters: async () => success(summarySemestersFixture),
        listPrograms: async () => success(summaryProgramsFixture),
      },
    );

    expect(invalidView.loadError).toBeNull();
    expect(invalidView.filters).toEqual({});
    expect(invalidView.rows).toHaveLength(2);
  });
});
