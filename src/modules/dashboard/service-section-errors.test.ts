import { describe, expect, it } from "vitest";
import { classContextMock } from "@/modules/classes";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { activeGanjilSemester } from "./dashboard-test-fixtures";
import { createDashboardService } from "./service";
import type { DashboardRepository } from "./types";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;

describe("dashboard section failures", () => {
  it("AC-UI-001.03 keeps counts and archive visible when the class table read fails", async () => {
    const repository: DashboardRepository = {
      async readInSnapshot(_actorId, operation) {
        return operation({
          async dashboardCounts() {
            return { programCount: 2, activeStudentCount: 5 };
          },
          async countClassesInActiveSemesters() {
            return 1;
          },
          async activeSemesters() {
            return [activeGanjilSemester];
          },
          async listActiveSemesterClasses() {
            throw new Error("postgres://app_runtime:secret@127.0.0.1:55322/postgres");
          },
          async getArchiveCompleteness() {
            return { classCount: 1, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 };
          },
          async listArchiveSummary() {
            return [];
          },
        });
      },
    };

    const result = await createDashboardService(repository).getOperationalSummary(actor);

    expect(result.ok).toBe(true);

    if (!result.ok) return;

    expect(result.data.programCount).toBe(2);
    expect(result.data.activeStudentCount).toBe(5);
    expect(result.data.classes).toEqual({
      ok: false,
      error: {
        code: "CLASSES_UNAVAILABLE",
        message: "Daftar kelas semester aktif belum dapat dimuat. Silakan coba lagi.",
      },
    });
    expect(result.data.archive).toEqual({
      ok: true,
      data: { classCount: 1, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 },
    });
    expect(JSON.stringify(result)).not.toContain("app_runtime");
    expect(JSON.stringify(result)).not.toContain("55322");
  });

  it("AC-UI-001.03 marks archive status unavailable without hiding the class table when archive reads fail", async () => {
    const repository: DashboardRepository = {
      async readInSnapshot(_actorId, operation) {
        return operation({
          async dashboardCounts() {
            return { programCount: 1, activeStudentCount: 1 };
          },
          async countClassesInActiveSemesters() {
            return 1;
          },
          async activeSemesters() {
            return [activeGanjilSemester];
          },
          async listActiveSemesterClasses() {
            return [classContextMock];
          },
          async getArchiveCompleteness() {
            throw new Error("archive summary unavailable");
          },
          async listArchiveSummary() {
            throw new Error("archive summary unavailable");
          },
        });
      },
    };

    const result = await createDashboardService(repository).getOperationalSummary(actor);

    expect(result.ok).toBe(true);

    if (!result.ok) return;

    expect(result.data.classes).toEqual({
      ok: true,
      data: [
        {
          id: classContextMock.id,
          name: classContextMock.name,
          cohortYear: classContextMock.cohortYear,
          courseName: classContextMock.course.name,
          programName: classContextMock.program.name,
          pjmkName: null,
          activeStudentCount: 0,
          dhk: null,
          dhun: null,
        },
      ],
    });
    expect(result.data.archive).toEqual({
      ok: false,
      error: {
        code: "ARCHIVE_UNAVAILABLE",
        message: "Status arsip semester aktif belum dapat dimuat. Silakan coba lagi.",
      },
    });
  });
});
