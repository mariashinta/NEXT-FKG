import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadArchiveSummaryPageData } from "@/app/(dashboard)/arsip/verifikasi/archive-summary-loader";
import { ArchiveSummaryScreen } from "@/app/(dashboard)/arsip/verifikasi/archive-summary-screen";
import {
  createArchiveSummaryService,
  createArchiveUploadService,
  type ArchiveCompleteness,
  type ArchiveSummaryService,
} from "@/modules/archive";
import {
  PostgresArchiveRepository,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";
import { findAdministratorByVerifiedAuthUserId, type Administrator } from "@/modules/identity";
import { success } from "@/modules/shared";
import { closeDatabase } from "@/server/db/database";
import { uploadCompletedArchiveFixture } from "./archive-remove-fixtures";
import { closeArchiveSummaryFixtures, withArchiveSummaryFixture } from "./archive-summary-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;
const initialPdfBytes = new TextEncoder().encode("%PDF-1.7 snapshot initial dhk");
const concurrentPngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x55]);

function readTestIdText(fragment: string, testId: string): string {
  const match = new RegExp(`data-testid="${testId}"[^>]*>(?:<[^>]+>)*([^<]+)`).exec(fragment);

  if (!match?.[1]) {
    throw new Error(`Expected element with data-testid="${testId}" in rendered markup.`);
  }

  return match[1].trim();
}

function summarizeRenderedTable(markup: string): ArchiveCompleteness {
  const tbodyMatch = /<tbody\b[^>]*>([\s\S]*?)<\/tbody>/.exec(markup);

  if (!tbodyMatch?.[1]) {
    throw new Error("Expected rendered archive summary table body.");
  }

  const rowMatches = tbodyMatch[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g);
  let classCount = 0;
  let dhkUploaded = 0;
  let dhunUploaded = 0;
  let completeClassCount = 0;

  for (const [, rowMarkup] of rowMatches) {
    classCount += 1;
    const hasDhk = readTestIdText(rowMarkup, "archive-row-dhk") === "Sudah Unggah";
    const hasDhun = readTestIdText(rowMarkup, "archive-row-dhun") === "Sudah Unggah";

    if (hasDhk) dhkUploaded += 1;

    if (hasDhun) dhunUploaded += 1;

    if (hasDhk && hasDhun) completeClassCount += 1;
  }

  return {
    classCount,
    dhkUploaded,
    dhunUploaded,
    completeClassCount,
  };
}

describe("archive workspace summary snapshot PostgreSQL integration", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    const resolved = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!resolved) throw new Error("The QA user must have an Administrator profile.");

    administrator = resolved;
  });

  afterAll(async () => {
    await closeDatabase();
    await closeArchiveSummaryFixtures();
  });

  it("AC-AR-005.01 AC-AR-005.02 serves rendered table rows and summary counters from one shared snapshot when an upload commits during loading", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const repository = new PostgresArchiveRepository(store);
    const realSummaryService = createArchiveSummaryService(repository);
    const uploadService = createArchiveUploadService(repository);

    await withArchiveSummaryFixture(administrator, store, async (fixture, keys) => {
      await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.tieLowClassId,
        kind: "dhk",
        fileName: "DHK_INITIAL.pdf",
        fileType: "application/pdf",
        bytes: initialPdfBytes,
      });

      const uploadCommitted = Promise.withResolvers<void>();
      let startedUpload = false;

      function triggerConcurrentUpload(): Promise<void> {
        if (!startedUpload) {
          startedUpload = true;
          void uploadCompletedArchiveFixture(uploadService, administrator, keys, {
            classId: fixture.tieLowClassId,
            kind: "dhun",
            fileName: "DHUN_CONCURRENT.png",
            fileType: "image/png",
            bytes: concurrentPngBytes,
          }).then(
            () => uploadCommitted.resolve(),
            (cause: unknown) => uploadCommitted.reject(cause),
          );
        }

        return uploadCommitted.promise;
      }

      const summaryService: ArchiveSummaryService = {
        async listArchiveSummary(actor, scope) {
          await triggerConcurrentUpload();

          return realSummaryService.listArchiveSummary(actor, scope);
        },
        getCompleteness(actor, scope) {
          return realSummaryService.getCompleteness(actor, scope);
        },
        getWorkspaceSummary(actor, scope) {
          return realSummaryService.getWorkspaceSummary(actor, scope);
        },
        exportArchiveSummary(actor, scope) {
          return realSummaryService.exportArchiveSummary(actor, scope);
        },
      };

      const pageData = await loadArchiveSummaryPageData(
        administrator,
        { semesterId: fixture.semesterCurrentGanjilId },
        {
          summaryService,
          async listSemesters() {
            await triggerConcurrentUpload();

            return success([]);
          },
          async listPrograms() {
            return success([]);
          },
        },
      );

      await uploadCommitted.promise;

      expect(pageData.loadError).toBeNull();
      expect(pageData.rows).toHaveLength(3);

      const markup = renderToStaticMarkup(createElement(ArchiveSummaryScreen, pageData));
      const renderedTable = summarizeRenderedTable(markup);

      expect({
        classCount: Number.parseInt(readTestIdText(markup, "archive-summary-total"), 10),
        completeClassCount: Number.parseInt(readTestIdText(markup, "archive-summary-complete"), 10),
        incompleteClassCount: Number.parseInt(
          readTestIdText(markup, "archive-summary-incomplete"),
          10,
        ),
      }).toEqual({
        classCount: renderedTable.classCount,
        completeClassCount: renderedTable.completeClassCount,
        incompleteClassCount: renderedTable.classCount - renderedTable.completeClassCount,
      });

      const refreshed = await realSummaryService.getWorkspaceSummary(administrator, {
        semesterId: fixture.semesterCurrentGanjilId,
      });

      expect(refreshed).toMatchObject({
        ok: true,
        data: {
          completeness: {
            classCount: 3,
            dhkUploaded: 1,
            dhunUploaded: 1,
            completeClassCount: 1,
          },
        },
      });
    });
  });
});
