import { createServer, type Socket } from "node:net";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { closeDatabase } from "@/server/db/database";
import { activeGanjilSemester, activeGenapSemester } from "./dashboard-test-fixtures";
import { PostgresDashboardRepository } from "./postgres-repository";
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

const serverAddressSchema = z.object({ port: z.number().int().positive() });

async function withDatabaseUrl(databaseUrl: string, operation: () => Promise<void>): Promise<void> {
  const previousDatabaseUrl = process.env.DATABASE_URL;
  await closeDatabase();
  process.env.DATABASE_URL = databaseUrl;

  try {
    await operation();
  } finally {
    await closeDatabase();

    if (previousDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = previousDatabaseUrl;
    }
  }
}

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

  it("AC-UI-001.03 contains archive section failures without leaking internal details", async () => {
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
          async listActiveSemesterClasses() {
            return [];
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
          async listArchiveSummary() {
            return [];
          },
        });
      },
    };

    const result = await createDashboardService(repository).getOperationalSummary(actor);

    expect(result).toMatchObject({
      ok: true,
      data: {
        programCount: 2,
        activeClassCount: 2,
        activeStudentCount: 5,
        classes: { ok: true, data: [] },
        archive: {
          ok: false,
          error: {
            code: "ARCHIVE_UNAVAILABLE",
            message: "Status arsip semester aktif belum dapat dimuat. Silakan coba lagi.",
          },
        },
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
          async listActiveSemesterClasses() {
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
          async listArchiveSummary() {
            return [];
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

  it("AC-DASH-001.03 maps PostgreSQL connection timeouts and unreachable ports to DEPENDENCY_UNAVAILABLE via the public service", async () => {
    const sockets = new Set<Socket>();

    const server = createServer((socket) => {
      sockets.add(socket);
      socket.on("close", () => sockets.delete(socket));
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));

    const { port } = serverAddressSchema.parse(server.address());

    try {
      await withDatabaseUrl(
        `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?connect_timeout=1`,
        async () => {
          const timeoutResult = await createDashboardService(
            new PostgresDashboardRepository(),
          ).getOperationalSummary(actor);

          expect(timeoutResult).toEqual({
            ok: false,
            error: {
              code: "DEPENDENCY_UNAVAILABLE",
              message: "Ringkasan dasbor belum dapat dimuat. Silakan coba lagi.",
            },
          });
        },
      );
    } finally {
      for (const socket of sockets) socket.destroy();

      await new Promise<void>((resolve) => server.close(() => resolve()));
    }

    await withDatabaseUrl(
      `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?connect_timeout=1`,
      async () => {
        const refusedResult = await createDashboardService(
          new PostgresDashboardRepository(),
        ).getOperationalSummary(actor);

        expect(refusedResult).toEqual({
          ok: false,
          error: {
            code: "DEPENDENCY_UNAVAILABLE",
            message: "Ringkasan dasbor belum dapat dimuat. Silakan coba lagi.",
          },
        });
      },
    );
  }, 10_000);
});
