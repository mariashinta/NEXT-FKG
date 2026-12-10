import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createArchiveSummaryExportGetHandler } from "@/app/api/archive/summary/export/export-handler";
import { createDocumentDownloadGetHandler } from "@/app/api/classes/[classId]/documents/[kind]/download-handler";
import { createDashboardService } from "@/modules/dashboard";
import { PostgresDashboardRepository } from "@/modules/dashboard/server";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import type { Result } from "@/modules/shared";
import { archiveSummaryService } from "@/server/archive";
import { classesDataService } from "@/server/classes";
import { closeDatabase } from "@/server/db/database";
import { gradesDataService } from "@/server/grades";
import { lecturerDataService, programDataService, studentDataService } from "@/server/master-data";
import { operationalDocumentsService } from "@/server/operational-documents";
import { createQaAdministratorId } from "./master-data-fixtures";
import {
  assertTimingTarget,
  measureOperation,
  measureStagedOperation,
  printTimingSummaries,
  type StagedTimingSummary,
  type TimingSummary,
} from "./performance-metrics";
import {
  createResponseTimeFixture,
  removeResponseTimeFixture,
  type ResponseTimeFixture,
} from "./response-time-fixtures";

const standardTargetMs = 2_000;
const exportTargetMs = 5_000;
const readIterations = 20;
const exportIterations = 10;
const writeIterations = 10;

const dashboardService = createDashboardService(new PostgresDashboardRepository());

let administrator: Administrator | null = null;
let fixture: ResponseTimeFixture | null = null;

function requireAdministrator(): Administrator {
  if (!administrator) throw new Error("The QA user must have an Administrator profile.");

  return administrator;
}

function requireFixture(): ResponseTimeFixture {
  if (!fixture) throw new Error("The response-time fixture was not created.");

  return fixture;
}

type MeasuredResult = Result<object>;

function assertOk<T>(result: Result<T>, label: string): T {
  if (!result.ok) {
    throw new Error(`${label}: ${result.error.code} ${result.error.message}`);
  }

  return result.data;
}

function assertSummaries(summaries: TimingSummary[]): void {
  printTimingSummaries(summaries);

  for (const summary of summaries) {
    assertTimingTarget(summary);
  }
}

describe("AC-UMUM.04 service response times", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    const resolved = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!resolved) throw new Error("The QA user must have an Administrator profile.");

    administrator = resolved;
    fixture = await createResponseTimeFixture(resolved.id);
  }, 180_000);

  afterAll(async () => {
    if (administrator && fixture) {
      await removeResponseTimeFixture(administrator.id, fixture);
    }

    await closeDatabase();
  }, 180_000);

  it("AC-UMUM.04 keeps list and detail reads within the 2 second target", async () => {
    const actor = requireAdministrator();
    const data = requireFixture();

    const scenarios: { name: string; operation: () => Promise<MeasuredResult> }[] = [
      {
        name: "program list",
        operation: () => programDataService.list(actor, { page: 1, limit: 25 }),
      },
      {
        name: "class list",
        operation: () => classesDataService.listClasses(actor, { page: 1, limit: 25 }),
      },
      {
        name: "student list",
        operation: () => studentDataService.list(actor, { page: 1, limit: 25 }),
      },
      {
        name: "lecturer list",
        operation: () => lecturerDataService.list(actor, { page: 1, limit: 25 }),
      },
      {
        name: "program detail",
        operation: () => programDataService.get(actor, data.primaryProgramId),
      },
      {
        name: "class detail",
        operation: () => classesDataService.getClassContext(actor, data.primaryClassId),
      },
      {
        name: "grade sheet detail",
        operation: () => gradesDataService.getGradeSheet(actor, data.primaryClassId),
      },
      {
        name: "archive summary list",
        operation: () => archiveSummaryService.listArchiveSummary(actor, {}),
      },
      {
        name: "operational dashboard summary",
        operation: () => dashboardService.getOperationalSummary(actor),
      },
    ];

    const summaries: TimingSummary[] = [];

    for (const scenario of scenarios) {
      summaries.push(
        await measureOperation({
          name: scenario.name,
          thresholdMs: standardTargetMs,
          iterations: readIterations,
          warmupIterations: 2,
          operation: async () => {
            assertOk(await scenario.operation(), scenario.name);
          },
        }),
      );
    }

    assertSummaries(summaries);
    expect(summaries.length).toBeGreaterThan(0);
  }, 180_000);

  it("AC-UMUM.04 separates export render and transfer within the 5 second target", async () => {
    const data = requireFixture();

    const downloadHandler = createDocumentDownloadGetHandler({
      authorize: async () => ({ ok: true, administrator: requireAdministrator() }),
      service: operationalDocumentsService,
    });

    const archiveExportHandler = createArchiveSummaryExportGetHandler({
      authorize: async () => ({ ok: true, administrator: requireAdministrator() }),
      service: archiveSummaryService,
    });

    function downloadRequest(kind: string, format: string, query = ""): Request {
      return new Request(
        `http://127.0.0.1/api/classes/${data.primaryClassId}/documents/${kind}?format=${format}${query}`,
      );
    }

    function downloadContext(kind: string) {
      return { params: Promise.resolve({ classId: data.primaryClassId, kind }) };
    }

    const scenarios: { name: string; request: () => Promise<Response> }[] = [
      {
        name: "DHK PDF",
        request: () => downloadHandler(downloadRequest("dhk", "pdf"), downloadContext("dhk")),
      },
      {
        name: "DHK XLSX",
        request: () => downloadHandler(downloadRequest("dhk", "xlsx"), downloadContext("dhk")),
      },
      {
        name: "DHUN PDF",
        request: () =>
          downloadHandler(downloadRequest("dhun", "pdf", "&examType=uts"), downloadContext("dhun")),
      },
      {
        name: "filled grade form PDF",
        request: () =>
          downloadHandler(
            downloadRequest("filled-grade-form", "pdf"),
            downloadContext("filled-grade-form"),
          ),
      },
      {
        name: "archive summary CSV",
        request: () =>
          archiveExportHandler(new Request("http://127.0.0.1/api/archive/summary/export")),
      },
    ];

    const staged: StagedTimingSummary[] = [];

    for (const scenario of scenarios) {
      staged.push(
        await measureStagedOperation({
          name: scenario.name,
          thresholdMs: exportTargetMs,
          iterations: exportIterations,
          warmupIterations: 2,
          operation: async () => {
            const startedAt = performance.now();
            const response = await scenario.request();
            const renderMs = performance.now() - startedAt;

            if (response.status !== 200) {
              const body = await response.text();

              throw new Error(`${scenario.name}: HTTP ${response.status} ${body}`);
            }

            const bytes = await response.arrayBuffer();
            const transferMs = performance.now() - startedAt - renderMs;

            if (bytes.byteLength === 0) {
              throw new Error(`${scenario.name}: the export produced an empty file.`);
            }

            return { renderMs, transferMs };
          },
        }),
      );
    }

    printTimingSummaries(staged.flatMap((stage) => [stage.render, stage.transfer, stage.total]));

    for (const stage of staged) {
      assertTimingTarget(stage.render);
      assertTimingTarget(stage.transfer);
      assertTimingTarget(stage.total);
    }

    expect(staged).toHaveLength(scenarios.length);
  }, 180_000);

  it("AC-UMUM.04 keeps CRUD writes within the 2 second target", async () => {
    const actor = requireAdministrator();
    const createdProgramIds: string[] = [];
    const suffix = randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();

    const createSummary = await measureOperation({
      name: "program CRUD create",
      thresholdMs: standardTargetMs,
      iterations: writeIterations,
      operation: async (iteration) => {
        const created = assertOk(
          await programDataService.create(actor, {
            code: `PERF-${suffix}-${iteration}`,
            name: `Program Performa CRUD ${iteration}`,
            level: "S2",
            defaultCapacity: 12,
          }),
          "program CRUD create",
        );

        createdProgramIds.push(created.id);
      },
    });

    const updateSummary = await measureOperation({
      name: "program CRUD update",
      thresholdMs: standardTargetMs,
      iterations: writeIterations,
      operation: async (iteration) => {
        const programId = createdProgramIds[iteration];

        if (!programId) throw new Error("The program to update was not created.");

        assertOk(
          await programDataService.update(actor, programId, {
            name: `Program Performa CRUD ${iteration} diperbarui`,
          }),
          "program CRUD update",
        );
      },
    });

    const removeSummary = await measureOperation({
      name: "program CRUD remove",
      thresholdMs: standardTargetMs,
      iterations: writeIterations,
      operation: async (iteration) => {
        const programId = createdProgramIds[iteration];

        if (!programId) throw new Error("The program to remove was not created.");

        assertOk(await programDataService.remove(actor, programId), "program CRUD remove");
      },
    });

    assertSummaries([createSummary, updateSummary, removeSummary]);
    expect(
      createSummary.sampleCount + updateSummary.sampleCount + removeSummary.sampleCount,
    ).toBeGreaterThan(0);
  }, 180_000);

  it("AC-UMUM.04 keeps grade writes within the 2 second target", async () => {
    const actor = requireAdministrator();
    const data = requireFixture();

    const summary = await measureOperation({
      name: "grade save with revision read",
      thresholdMs: standardTargetMs,
      iterations: writeIterations,
      operation: async () => {
        const sheet = assertOk(
          await gradesDataService.getGradeSheet(actor, data.primaryClassId),
          "grade sheet read before save",
        );

        const row = sheet.rows[0];

        if (!row) throw new Error("The primary class must have an active student.");

        assertOk(
          await gradesDataService.saveGradeEdits(actor, data.primaryClassId, {
            rosterVersion: sheet.rosterVersion,
            edits: [
              {
                studentId: row.studentId,
                revision: row.grade?.revision ?? null,
                method: "angka",
                numericGrade: 80,
              },
            ],
          }),
          "grade save",
        );
      },
    });

    assertSummaries([summary]);
    expect(summary.sampleCount).toBeGreaterThan(0);
  }, 180_000);
});
