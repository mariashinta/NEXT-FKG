import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type ArchiveObjectStore,
  MemoryArchiveObjectStore,
  createArchiveHistoryService,
  createArchiveOperationService,
  createArchiveRemoveService,
  createArchiveUploadService,
  reconcileArchiveOperations,
} from "@/modules/archive";
import {
  PostgresArchiveReconciliationStore,
  PostgresArchiveRepository,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity";
import type { Administrator } from "@/modules/identity";
import { readArchiveReconcilerDatabaseUrl } from "@/server/config";
import { closeDatabase } from "@/server/db/database";
import {
  closeArchiveRemoveFixtures,
  uploadCompletedArchiveFixture,
  withDeletionFailureOnClass,
  withTwoClassArchiveRemoveFixture,
} from "./archive-remove-fixtures";
import {
  closeArchiveUploadFixtures,
  getMigrationDatabase,
  withPublicationFailureOnClass,
  withTwoClassArchiveUploadFixture,
} from "./archive-upload-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;
const pdfBytes = new TextEncoder().encode("%PDF-1.7 stack reconciliation payload");
const reconcilerUrl = readArchiveReconcilerDatabaseUrl() ?? "";

function createDeferred() {
  let resolvePromise: (() => void) | undefined;

  const promise = new Promise<void>((resolve) => {
    resolvePromise = resolve;
  });

  return {
    promise,
    resolve: () => {
      resolvePromise?.();
    },
  };
}

describe("archive reconciliation PostgreSQL and SeaweedFS recovery", () => {
  beforeAll(async () => {
    if (!reconcilerUrl) {
      throw new Error(
        "ARCHIVE_RECONCILER_DATABASE_URL is required for stack reconciliation tests.",
      );
    }

    const verifiedId = await createQaAdministratorId();
    const resolved = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!resolved) throw new Error("The QA user must have an Administrator profile.");

    administrator = resolved;
  });

  afterAll(async () => {
    await closeDatabase();
    await closeArchiveUploadFixtures();
    await closeArchiveRemoveFixtures();
  });

  it("AC-AR-001.03 AC-AR-003.04 AC-AR-004.03 recovers PUT before DB commit failure after restart and publishes once", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const repository = new PostgresArchiveRepository(store);
    const uploadService = createArchiveUploadService(repository);
    const historyService = createArchiveHistoryService(repository);
    const operationService = createArchiveOperationService(repository);

    await withTwoClassArchiveUploadFixture(administrator, store, 9976, async (fixture, keys) => {
      const priorReqId = randomUUID();
      const pendingReqId = randomUUID();

      keys.push(
        `archive/${fixture.classAId}/${priorReqId}`,
        `archive/${fixture.classAId}/${pendingReqId}`,
      );

      const priorUpload = await uploadService.upload(administrator, {
        classId: fixture.classAId,
        kind: "dhk",
        requestId: priorReqId,
        file: new File([pdfBytes], "DHK_Prior.pdf", { type: "application/pdf" }),
      });

      expect(priorUpload).toMatchObject({ ok: true, data: { status: "completed" } });

      const migrationDb = getMigrationDatabase();

      const [beforeFailure] = await migrationDb`
        SELECT last_changed_at FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ${fixture.classAId}
      `;

      await withPublicationFailureOnClass(fixture.classAId, async () => {
        const failedCommit = await uploadService.upload(administrator, {
          classId: fixture.classAId,
          kind: "dhk",
          requestId: pendingReqId,
          file: new File([pdfBytes], "DHK_CommittedLater.pdf", { type: "application/pdf" }),
        });

        expect(failedCommit).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
      });

      const [duringPending] = await migrationDb`
        SELECT last_changed_at FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ${fixture.classAId}
      `;

      expect(duringPending?.last_changed_at).toEqual(beforeFailure?.last_changed_at);

      const restartedStore = new PostgresArchiveReconciliationStore(reconcilerUrl);

      try {
        const summary = await reconcileArchiveOperations(restartedStore, store, {
          now: () => new Date(Date.now() + 60_000),
        });

        expect(summary).toMatchObject({ pendingProcessed: 1, succeeded: 1 });
      } finally {
        await restartedStore.close();
      }

      const opResult = await operationService.getOperation(
        administrator,
        fixture.classAId,
        pendingReqId,
      );

      expect(opResult).toMatchObject({ ok: true, data: { status: "completed" } });

      if (!opResult.ok || opResult.data.status !== "completed") {
        throw new Error("Expected reconciled upload operation to be completed.");
      }

      const [afterRecovery] = await migrationDb`
        SELECT
          s.last_changed_at = d.created_at AS matches_latest,
          s.last_changed_at > ${beforeFailure?.last_changed_at} AS advanced_timestamp,
          (SELECT count(*)::int FROM academic.arsip_dokumen WHERE kelas_id = ${fixture.classAId}) AS entries
        FROM academic.arsip_ringkasan_kelas s
        JOIN academic.arsip_dokumen d ON d.id = ${opResult.data.archiveId}
        WHERE s.kelas_id = ${fixture.classAId}
      `;

      expect(afterRecovery).toEqual({
        matches_latest: true,
        advanced_timestamp: true,
        entries: 2,
      });

      const retrySameId = await uploadService.upload(administrator, {
        classId: fixture.classAId,
        kind: "dhk",
        requestId: pendingReqId,
        file: new File([pdfBytes], "DHK_CommittedLater.pdf", { type: "application/pdf" }),
      });

      expect(retrySameId).toEqual(opResult);

      const history = await historyService.listHistory(administrator, fixture.classAId);

      expect(history.ok && history.data).toHaveLength(2);
    });
  });

  it("AC-AR-003.04 AC-AR-004.04 recovers DELETE before DB commit failure and serializes with concurrent runtime locks", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const repository = new PostgresArchiveRepository(store);
    const uploadService = createArchiveUploadService(repository);
    const removeService = createArchiveRemoveService(repository);
    const historyService = createArchiveHistoryService(repository);
    const operationService = createArchiveOperationService(repository);

    await withTwoClassArchiveRemoveFixture(administrator, store, 9977, async (fixture, keys) => {
      const target = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.classAId,
        kind: "dhk",
        fileName: "DHK_DeleteCommitFail.pdf",
        fileType: "application/pdf",
        bytes: pdfBytes,
      });

      const deleteReqId = randomUUID();

      await withDeletionFailureOnClass(fixture.classAId, async () => {
        const failedDeleteCommit = await removeService.remove(administrator, {
          classId: fixture.classAId,
          archiveId: target.archiveId,
          requestId: deleteReqId,
        });

        expect(failedDeleteCommit).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
      });

      const reconcilerStore = new PostgresArchiveReconciliationStore(reconcilerUrl);

      try {
        const summary = await reconcileArchiveOperations(reconcilerStore, store, {
          now: () => new Date(Date.now() + 60_000),
        });

        expect(summary).toMatchObject({ pendingProcessed: 1, succeeded: 1 });
      } finally {
        await reconcilerStore.close();
      }

      await expect(
        operationService.getOperation(administrator, fixture.classAId, deleteReqId),
      ).resolves.toEqual({
        ok: true,
        data: { status: "completed", archiveId: target.archiveId },
      });
      await expect(historyService.listHistory(administrator, fixture.classAId)).resolves.toEqual({
        ok: true,
        data: [],
      });

      const backingMemoryStore = new MemoryArchiveObjectStore();
      const enteredPut = createDeferred();
      const gate = createDeferred();

      const memoryStore: ArchiveObjectStore = {
        head: backingMemoryStore.head.bind(backingMemoryStore),
        open: backingMemoryStore.open.bind(backingMemoryStore),
        delete: backingMemoryStore.delete.bind(backingMemoryStore),
        checkBucket: backingMemoryStore.checkBucket.bind(backingMemoryStore),
        async put(key, fileToPut, sha256) {
          enteredPut.resolve();
          await gate.promise;

          return backingMemoryStore.put(key, fileToPut, sha256);
        },
      };

      const gatedUploadService = createArchiveUploadService(
        new PostgresArchiveRepository(memoryStore),
      );

      const concurrentReqId = randomUUID();

      const inFlightUpload = gatedUploadService.upload(administrator, {
        classId: fixture.classBId,
        kind: "dhun",
        requestId: concurrentReqId,
        file: new File([pdfBytes], "DHUN_Lock.pdf", { type: "application/pdf" }),
      });

      await enteredPut.promise;

      const lockCheckStore = new PostgresArchiveReconciliationStore(reconcilerUrl);

      try {
        const skippedDuringLock = await reconcileArchiveOperations(lockCheckStore, memoryStore, {
          now: () => new Date(Date.now() + 60_000),
        });

        expect(skippedDuringLock.skippedLocked).toBeGreaterThanOrEqual(1);
      } finally {
        await lockCheckStore.close();
      }

      gate.resolve();

      await expect(inFlightUpload).resolves.toMatchObject({
        ok: true,
        data: { status: "completed" },
      });

      const historyB = await historyService.listHistory(administrator, fixture.classBId);

      expect(historyB.ok && historyB.data).toHaveLength(1);
    });
  });
});
