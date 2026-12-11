import { describe, expect, it } from "vitest";
import { classRecordMock } from "@/modules/classes";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import {
  classGanjilOlderId,
  classGenapNewestId,
  classGenapOlderId,
  createSeededDashboardRepositories,
} from "./dashboard-class-test-fixtures";
import { MemoryDashboardRepository } from "./memory-repository";
import { createDashboardService } from "./service";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;

describe("dashboard active semester class rows", () => {
  it("AC-UI-001.03 lists at most three classes across active semesters with roster counts and DHK/DHUN status", async () => {
    const { masterData, classes, archive } = createSeededDashboardRepositories();

    const service = createDashboardService(
      new MemoryDashboardRepository({ masterData, classes, archive }),
    );

    const result = await service.getOperationalSummary(actor);

    expect(result.ok).toBe(true);

    if (!result.ok) return;

    expect(result.data.classes).toEqual({
      ok: true,
      data: [
        {
          id: classGenapOlderId,
          name: "PPDGS - KONS - 2025",
          cohortYear: classRecordMock.cohortYear,
          courseName: "Endodontik Lanjut",
          programName: "Konservasi Gigi",
          pjmkName: null,
          activeStudentCount: 0,
          dhk: "menunggu",
          dhun: "menunggu",
        },
        {
          id: classGenapNewestId,
          name: "PPDGS - KONS - 2026",
          cohortYear: classRecordMock.cohortYear,
          courseName: "Endodontik Lanjut",
          programName: "Konservasi Gigi",
          pjmkName: null,
          activeStudentCount: 0,
          dhk: "sudah_unggah",
          dhun: "sudah_unggah",
        },
        {
          id: classGanjilOlderId,
          name: "S2 - MIKG - 2025",
          cohortYear: classRecordMock.cohortYear,
          courseName: "Metodologi Penelitian",
          programName: "Magister Ilmu Kedokteran Gigi",
          pjmkName: "drg. Maya Putri",
          activeStudentCount: 2,
          dhk: "sudah_unggah",
          dhun: "menunggu",
        },
      ],
    });

    expect(result.data.classes.ok && result.data.classes.data).toHaveLength(3);
    expect(result.data.archive).toEqual({
      ok: true,
      data: { classCount: 4, dhkUploaded: 2, dhunUploaded: 1, completeClassCount: 1 },
    });
    expect(result.data.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });
});
