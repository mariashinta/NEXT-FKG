import { performance } from "node:perf_hooks";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createArchiveSummaryExportGetHandler } from "@/app/api/archive/summary/export/export-handler";
import { createDocumentDownloadGetHandler } from "@/app/api/classes/[classId]/documents/[kind]/download-handler";
import type { Administrator } from "@/modules/identity";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity/postgres-repository";
import { archiveSummaryService } from "@/server/archive";
import { closeDatabase } from "@/server/db/database";
import { operationalDocumentsService } from "@/server/operational-documents";
import { createQaAdministratorId } from "./master-data-fixtures";
import {
  assertTimingTarget,
  measureStagedOperation,
  printTimingSummaries,
  type StagedTimingSummary,
} from "./performance-metrics";
import { createResponseTimeFixture, type ResponseTimeFixture } from "./response-time-fixtures";
import { removeResponseTimeFixture } from "./response-time-fixture-cleanup";

const exportTargetMs = 5_000;
const exportIterations = 10;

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

describe("AC-UMUM.04 export render and transfer times", () => {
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
  }, 300_000);
});
