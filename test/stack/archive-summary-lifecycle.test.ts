import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createArchiveHistoryService,
  createArchiveRemoveService,
  createArchiveSummaryService,
  createArchiveUploadService,
  reconcileArchiveOperations,
  type ArchiveSummaryRow,
  type ArchiveSummaryService,
} from "@/modules/archive";
import {
  PostgresArchiveReconciliationStore,
  PostgresArchiveRepository,
  SeaweedFsArchiveObjectStore,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity";
import type { Administrator } from "@/modules/identity";
import { readArchiveReconcilerDatabaseUrl } from "@/server/config";
import { closeDatabase } from "@/server/db/database";
import { uploadCompletedArchiveFixture } from "./archive-remove-fixtures";
import { closeArchiveSummaryFixtures, withArchiveSummaryFixture } from "./archive-summary-fixtures";
import { withPublicationFailureOnClass } from "./archive-upload-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;
const pdfV1 = new TextEncoder().encode("%PDF-1.7 stack summary lifecycle v1");
const pdfV2 = new TextEncoder().encode("%PDF-1.7 stack summary lifecycle v2");
const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x45]);
const reconcilerUrl = readArchiveReconcilerDatabaseUrl() ?? "";

async function readClassRow(
  service: ArchiveSummaryService,
  semesterId: string,
  classId: string,
): Promise<ArchiveSummaryRow> {
  const result = await service.listArchiveSummary(administrator, { semesterId });

  if (!result.ok) {
    throw new Error(`Expected summary result, got ${result.error.code}.`);
  }

  const row = result.data.find((item) => item.classId === classId);

  if (!row) {
    throw new Error(`Expected summary row for class ${classId}.`);
  }

  return row;
}

function requireTimestamp(value: string | null): number {
  if (!value) {
    throw new Error("Expected non-null lastChangedAt.");
  }

  return Date.parse(value);
}

describe("archive summary lifecycle PostgreSQL integration", () => {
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

  it("AC-AR-003.04 AC-AR-004.04 AC-AR-005.03 reflects multi-version delete, delete-last-entry, failed/pending upload isolation, and reconciliation in subsequent reads", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const repository = new PostgresArchiveRepository(store);
    const summaryService = createArchiveSummaryService(repository);
    const historyService = createArchiveHistoryService(repository);
    const uploadService = createArchiveUploadService(repository);
    const removeService = createArchiveRemoveService(repository);

    const unreachableService = createArchiveUploadService(
      new PostgresArchiveRepository(
        new SeaweedFsArchiveObjectStore({
          endpoint: "http://127.0.0.1:9",
          region: "us-east-1",
          forcePathStyle: true,
          bucket: "arsip-fkg-test",
          accessKeyId: "test-key",
          secretAccessKey: "test-secret",
          requestTimeoutMs: 500,
        }),
      ),
    );

    await withArchiveSummaryFixture(administrator, store, async (fixture, keys) => {
      const semesterId = fixture.semesterCurrentGanjilId;

      const dhk1 = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.tieLowClassId,
        kind: "dhk",
        fileName: "DHK_v1.pdf",
        fileType: "application/pdf",
        bytes: pdfV1,
      });

      const dhk2 = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.tieLowClassId,
        kind: "dhk",
        fileName: "DHK_v2.pdf",
        fileType: "application/pdf",
        bytes: pdfV2,
      });

      const dhun = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.tieLowClassId,
        kind: "dhun",
        fileName: "DHUN_1.png",
        fileType: "image/png",
        bytes: pngBytes,
      });

      const afterUploads = await readClassRow(summaryService, semesterId, fixture.tieLowClassId);
      const afterUploadsMs = requireTimestamp(afterUploads.lastChangedAt);

      await removeService.remove(administrator, {
        classId: fixture.tieLowClassId,
        archiveId: dhk1.archiveId,
        requestId: randomUUID(),
      });

      const afterFirstDelete = await readClassRow(
        summaryService,
        semesterId,
        fixture.tieLowClassId,
      );

      const afterFirstDeleteMs = requireTimestamp(afterFirstDelete.lastChangedAt);

      expect(afterFirstDeleteMs).toBeGreaterThan(afterUploadsMs);
      expect(afterFirstDelete).toMatchObject({
        dhk: "sudah_unggah",
        dhun: "sudah_unggah",
        completedKinds: 2,
      });

      await removeService.remove(administrator, {
        classId: fixture.tieLowClassId,
        archiveId: dhk2.archiveId,
        requestId: randomUUID(),
      });

      const afterLastDhkDelete = await readClassRow(
        summaryService,
        semesterId,
        fixture.tieLowClassId,
      );

      const afterLastDhkDeleteMs = requireTimestamp(afterLastDhkDelete.lastChangedAt);

      expect(afterLastDhkDeleteMs).toBeGreaterThan(afterFirstDeleteMs);
      expect(afterLastDhkDelete).toMatchObject({
        dhk: "menunggu",
        dhun: "sudah_unggah",
        completedKinds: 1,
      });
      await expect(summaryService.getCompleteness(administrator, { semesterId })).resolves.toEqual({
        ok: true,
        data: { classCount: 3, dhkUploaded: 0, dhunUploaded: 1, completeClassCount: 0 },
      });

      await removeService.remove(administrator, {
        classId: fixture.tieLowClassId,
        archiveId: dhun.archiveId,
        requestId: randomUUID(),
      });

      const afterAllDeleted = await readClassRow(summaryService, semesterId, fixture.tieLowClassId);

      expect(requireTimestamp(afterAllDeleted.lastChangedAt)).toBeGreaterThan(afterLastDhkDeleteMs);
      await expect(
        historyService.listHistory(administrator, fixture.tieLowClassId),
      ).resolves.toEqual({
        ok: true,
        data: [],
      });
      await expect(
        historyService.getLastChangedAt(administrator, fixture.tieLowClassId),
      ).resolves.toEqual({
        ok: true,
        data: afterAllDeleted.lastChangedAt,
      });
      expect(afterAllDeleted).toMatchObject({
        dhk: "menunggu",
        dhun: "menunggu",
        completedKinds: 0,
      });
      await expect(summaryService.getCompleteness(administrator, { semesterId })).resolves.toEqual({
        ok: true,
        data: { classCount: 3, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 },
      });

      await unreachableService.upload(administrator, {
        classId: fixture.tieHighClassId,
        kind: "dhk",
        requestId: randomUUID(),
        file: new File([pdfV1], "DHK_Fail.pdf", { type: "application/pdf" }),
      });

      const pendingReqId = randomUUID();
      keys.push(`archive/${fixture.tieHighClassId}/${pendingReqId}`);

      await withPublicationFailureOnClass(fixture.tieHighClassId, async () => {
        await expect(
          uploadService.upload(administrator, {
            classId: fixture.tieHighClassId,
            kind: "dhk",
            requestId: pendingReqId,
            file: new File([pdfV1], "DHK_Pending.pdf", { type: "application/pdf" }),
          }),
        ).resolves.toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
      });

      expect(await readClassRow(summaryService, semesterId, fixture.tieHighClassId)).toMatchObject({
        dhk: "menunggu",
        completedKinds: 0,
        lastChangedAt: null,
      });

      if (!reconcilerUrl) {
        throw new Error(
          "ARCHIVE_RECONCILER_DATABASE_URL is required for reconciliation stack test.",
        );
      }

      const reconcilerStore = new PostgresArchiveReconciliationStore(reconcilerUrl);

      try {
        await reconcileArchiveOperations(reconcilerStore, store, {
          now: () => new Date(Date.now() + 60_000),
        });
      } finally {
        await reconcilerStore.close();
      }

      const afterReconcile = await readClassRow(summaryService, semesterId, fixture.tieHighClassId);

      expect(afterReconcile).toMatchObject({
        dhk: "sudah_unggah",
        dhun: "menunggu",
        completedKinds: 1,
      });
      expect(afterReconcile.lastChangedAt).not.toBeNull();
      await expect(summaryService.getCompleteness(administrator, { semesterId })).resolves.toEqual({
        ok: true,
        data: { classCount: 3, dhkUploaded: 1, dhunUploaded: 0, completeClassCount: 0 },
      });
    });
  });
});
