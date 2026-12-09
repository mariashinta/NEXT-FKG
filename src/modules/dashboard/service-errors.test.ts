import { describe, expect, it } from "vitest";
import { ArchiveRepositoryError } from "@/modules/archive/server";
import { ClassesRepositoryError } from "@/modules/classes/server";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { DashboardCountsRepositoryError } from "@/modules/master-data";
import { activeGanjilSemester, activeGenapSemester } from "./dashboard-test-fixtures";
import { mapDashboardDatabaseError } from "./postgres-repository";
import { DashboardRepositoryError } from "./repository";
import { createDashboardService } from "./service";
import type { DashboardRepository } from "./types";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;

describe("dashboard operational summary error handling", () => {
  it("AC-DASH-001.03 maps snapshot unavailability to DEPENDENCY_UNAVAILABLE with a safe retry message", async () => {
    const repository: DashboardRepository = {
      async readInSnapshot() {
        throw new DashboardRepositoryError("DEPENDENCY_UNAVAILABLE");
      },
    };

    const result = await createDashboardService(repository).getOperationalSummary(actor);

    expect(result).toEqual({
      ok: false,
      error: {
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Ringkasan dasbor belum dapat dimuat. Silakan coba lagi.",
      },
    });
  });

  it("AC-DASH-001.03 maps mid-aggregation failures without leaking internal details", async () => {
    const repository: DashboardRepository = {
      async readInSnapshot(_actorId, operation) {
        return operation({
          async dashboardCounts() {
            return { programCount: 2, activeStudentCount: 5 };
          },
          async countClassesInActiveSemesters() {
            return 2;
          },
          async activeSemesters() {
            return [activeGanjilSemester, activeGenapSemester];
          },
          async getArchiveCompleteness(scope) {
            if (scope.semesterId === activeGenapSemester.id) {
              throw new Error("postgres://app_runtime:secret@127.0.0.1:55322/postgres");
            }

            return {
              classCount: 1,
              dhkUploaded: 1,
              dhunUploaded: 0,
              completeClassCount: 0,
            };
          },
        });
      },
    };

    const result = await createDashboardService(repository).getOperationalSummary(actor);

    expect(result).toEqual({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Ringkasan dasbor belum dapat diproses. Silakan coba lagi.",
      },
    });
    expect(JSON.stringify(result)).not.toContain("app_runtime");
    expect(JSON.stringify(result)).not.toContain("55322");
  });

  it("AC-DASH-001.03 rejects negative snapshot counts as INTERNAL_ERROR", async () => {
    const repository: DashboardRepository = {
      async readInSnapshot(_actorId, operation) {
        return operation({
          async dashboardCounts() {
            return { programCount: 1, activeStudentCount: 1 };
          },
          async countClassesInActiveSemesters() {
            return -1;
          },
          async activeSemesters() {
            return [];
          },
          async getArchiveCompleteness() {
            return {
              classCount: 0,
              dhkUploaded: 0,
              dhunUploaded: 0,
              completeClassCount: 0,
            };
          },
        });
      },
    };

    const result = await createDashboardService(repository).getOperationalSummary(actor);

    expect(result).toEqual({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Ringkasan dasbor belum dapat diproses. Silakan coba lagi.",
      },
    });
  });

  it("AC-DASH-001.03 classifies connection and sibling repository errors into safe DashboardRepositoryError codes", () => {
    expect(mapDashboardDatabaseError({ code: "ECONNREFUSED" }).code).toBe("DEPENDENCY_UNAVAILABLE");
    expect(mapDashboardDatabaseError({ cause: { code: "57P01" } }).code).toBe(
      "DEPENDENCY_UNAVAILABLE",
    );
    expect(
      mapDashboardDatabaseError(new DashboardCountsRepositoryError("DEPENDENCY_UNAVAILABLE")).code,
    ).toBe("DEPENDENCY_UNAVAILABLE");
    expect(
      mapDashboardDatabaseError(new ClassesRepositoryError("DEPENDENCY_UNAVAILABLE")).code,
    ).toBe("DEPENDENCY_UNAVAILABLE");
    expect(
      mapDashboardDatabaseError(new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE")).code,
    ).toBe("DEPENDENCY_UNAVAILABLE");
    expect(mapDashboardDatabaseError(new Error("syntax error near SELECT")).code).toBe(
      "INTERNAL_ERROR",
    );
  });
});
