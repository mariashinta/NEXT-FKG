import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import {
  DashboardCountsRepositoryError,
  type DashboardCountsRepository,
} from "./dashboard-counts-repository";
import { createDashboardCountsService } from "./dashboard-counts-service";

describe("dashboard counts service", () => {
  it("AC-DASH-001.01 AC-UMUM.02 returns validated master counts from the repository", async () => {
    const repository: DashboardCountsRepository = {
      async dashboardCounts() {
        return { programCount: 3, activeStudentCount: 14 };
      },
    };

    const service = createDashboardCountsService(repository);

    await expect(service.dashboardCounts(scaffoldAdministrator)).resolves.toEqual({
      ok: true,
      data: { programCount: 3, activeStudentCount: 14 },
    });
  });

  it("AC-DASH-001.03 maps dependency, aggregation, and invalid count failures safely", async () => {
    const unavailableService = createDashboardCountsService({
      async dashboardCounts() {
        throw new DashboardCountsRepositoryError("DEPENDENCY_UNAVAILABLE");
      },
    });

    const unexpectedService = createDashboardCountsService({
      async dashboardCounts() {
        throw new Error("postgresql://secret@127.0.0.1/internal");
      },
    });

    const invalidCountService = createDashboardCountsService({
      async dashboardCounts() {
        return { programCount: -1, activeStudentCount: 0 };
      },
    });

    await expect(unavailableService.dashboardCounts(scaffoldAdministrator)).resolves.toEqual({
      ok: false,
      error: {
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Ringkasan data master belum dapat dimuat. Coba lagi.",
      },
    });

    const unexpectedResult = await unexpectedService.dashboardCounts(scaffoldAdministrator);

    expect(unexpectedResult).toEqual({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Ringkasan data master belum dapat diproses. Coba lagi.",
      },
    });
    expect(JSON.stringify(unexpectedResult)).not.toContain("postgresql://");

    await expect(invalidCountService.dashboardCounts(scaffoldAdministrator)).resolves.toEqual({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Ringkasan data master belum dapat diproses. Coba lagi.",
      },
    });
  });
});
