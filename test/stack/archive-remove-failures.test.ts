import { createHash, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  MemoryArchiveObjectStore,
  createArchiveHistoryService,
  createArchiveRemoveService,
  createArchiveUploadService,
} from "@/modules/archive";
import {
  PostgresArchiveRepository,
  SeaweedFsArchiveObjectStore,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity";
import type { Administrator } from "@/modules/identity";
import { closeDatabase } from "@/server/db/database";
import {
  closeArchiveRemoveFixtures,
  getRemoveMigrationDatabase,
  uploadCompletedArchiveFixture,
  withDeletionFailureOnClass,
  withTwoClassArchiveRemoveFixture,
} from "./archive-remove-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;
const pdfBytes = new TextEncoder().encode("%PDF-1.7 stack remove failure payload");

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

describe("archive remove PostgreSQL failure and recovery integration", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    const resolved = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!resolved) throw new Error("The QA user must have an Administrator profile.");

    administrator = resolved;
  });

  afterAll(async () => {
    await closeDatabase();
    await closeArchiveRemoveFixtures();
  });

  it("AC-AR-003.04 AC-AR-004.01 AC-AR-004.04 records failed on unreachable SeaweedFS, keeps entry and timestamp, restores preview, and succeeds with a new requestId", async () => {
    const liveStore = createSeaweedFsArchiveObjectStoreFromEnvironment();

    const unreachableStore = new SeaweedFsArchiveObjectStore({
      endpoint: "http://127.0.0.1:9",
      region: "us-east-1",
      forcePathStyle: true,
      bucket: "arsip-fkg-test",
      accessKeyId: "test-key",
      secretAccessKey: "test-secret",
      requestTimeoutMs: 1_000,
    });

    const uploadService = createArchiveUploadService(new PostgresArchiveRepository(liveStore));

    const failingRemoveService = createArchiveRemoveService(
      new PostgresArchiveRepository(unreachableStore),
    );

    const liveRemoveService = createArchiveRemoveService(new PostgresArchiveRepository(liveStore));
    const historyService = createArchiveHistoryService(new PostgresArchiveRepository(liveStore));

    await withTwoClassArchiveRemoveFixture(
      administrator,
      liveStore,
      9986,
      async (fixture, keys) => {
        const uploaded = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
          classId: fixture.classAId,
          kind: "dhk",
          fileName: "DHK_Fail_Delete.pdf",
          fileType: "application/pdf",
          bytes: pdfBytes,
        });

        const migrationDb = getRemoveMigrationDatabase();

        const [beforeFail] = await migrationDb`
        SELECT last_changed_at FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ${fixture.classAId}
      `;

        const failReqId = randomUUID();

        const failedDelete = await failingRemoveService.remove(administrator, {
          classId: fixture.classAId,
          archiveId: uploaded.archiveId,
          requestId: failReqId,
        });

        expect(failedDelete).toMatchObject({
          ok: true,
          data: { status: "failed", code: "STORAGE_UNAVAILABLE" },
        });

        const [afterFail] = await migrationDb`
        SELECT last_changed_at FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ${fixture.classAId}
      `;

        expect(afterFail?.last_changed_at).toEqual(beforeFail?.last_changed_at);
        await expect(liveStore.head(uploaded.objectKey)).resolves.not.toBeNull();
        await expect(
          historyService.listHistory(administrator, fixture.classAId),
        ).resolves.toMatchObject({
          ok: true,
          data: [{ id: uploaded.archiveId }],
        });

        const preview = await historyService.openPreview(
          administrator,
          fixture.classAId,
          uploaded.archiveId,
        );

        expect(preview.ok).toBe(true);

        if (preview.ok) {
          await preview.data.stream.cancel();
        }

        await expect(
          liveRemoveService.remove(administrator, {
            classId: fixture.classAId,
            archiveId: uploaded.archiveId,
            requestId: failReqId,
          }),
        ).resolves.toEqual(failedDelete);

        const retryOk = await liveRemoveService.remove(administrator, {
          classId: fixture.classAId,
          archiveId: uploaded.archiveId,
          requestId: randomUUID(),
        });

        expect(retryOk).toEqual({
          ok: true,
          data: { status: "completed", archiveId: uploaded.archiveId },
        });
        await expect(liveStore.head(uploaded.objectKey)).resolves.toBeNull();
      },
    );
  });

  it("AC-AR-004.01 AC-AR-004.04 enforces single active pending delete with CONFLICT and recovers via head() after DB commit failure", async () => {
    const liveStore = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const uploadService = createArchiveUploadService(new PostgresArchiveRepository(liveStore));
    const liveRemoveService = createArchiveRemoveService(new PostgresArchiveRepository(liveStore));
    const historyService = createArchiveHistoryService(new PostgresArchiveRepository(liveStore));

    await withTwoClassArchiveRemoveFixture(
      administrator,
      liveStore,
      9985,
      async (fixture, keys) => {
        const up1 = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
          classId: fixture.classAId,
          kind: "dhk",
          fileName: "DHK_DbFail.pdf",
          fileType: "application/pdf",
          bytes: pdfBytes,
        });

        const up2 = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
          classId: fixture.classAId,
          kind: "dhun",
          fileName: "DHUN_Conflict.pdf",
          fileType: "application/pdf",
          bytes: pdfBytes,
        });

        const dbFailReqId = randomUUID();

        await withDeletionFailureOnClass(fixture.classAId, async () => {
          const failedCommit = await liveRemoveService.remove(administrator, {
            classId: fixture.classAId,
            archiveId: up1.archiveId,
            requestId: dbFailReqId,
          });

          expect(failedCommit).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
        });

        const migrationDb = getRemoveMigrationDatabase();

        const [pendingOp] = await migrationDb`
        SELECT state FROM academic.arsip_operasi WHERE id = ${dbFailReqId}
      `;

        expect(pendingOp?.state).toBe("pending");
        await expect(liveStore.head(up1.objectKey)).resolves.toBeNull();
        await expect(
          historyService.openPreview(administrator, fixture.classAId, up1.archiveId),
        ).resolves.toMatchObject({ ok: false, error: { code: "ARCHIVE_DELETE_PENDING" } });
        await expect(
          liveRemoveService.remove(administrator, {
            classId: fixture.classAId,
            archiveId: up1.archiveId,
            requestId: randomUUID(),
          }),
        ).resolves.toMatchObject({ ok: false, error: { code: "CONFLICT" } });

        const recovered = await liveRemoveService.remove(administrator, {
          classId: fixture.classAId,
          archiveId: up1.archiveId,
          requestId: dbFailReqId,
        });

        expect(recovered).toEqual({
          ok: true,
          data: { status: "completed", archiveId: up1.archiveId },
        });

        const memoryStore = new MemoryArchiveObjectStore();
        await memoryStore.put(
          up2.objectKey,
          new File([pdfBytes], "DHUN_Conflict.pdf", { type: "application/pdf" }),
          createHash("sha256").update(pdfBytes).digest("hex"),
        );

        const gatedRemoveService = createArchiveRemoveService(
          new PostgresArchiveRepository(memoryStore),
        );

        const gate = createDeferred();
        memoryStore.schedule("delete", { gate: gate.promise });

        const leaderReqId = randomUUID();

        const leaderPromise = gatedRemoveService.remove(administrator, {
          classId: fixture.classAId,
          archiveId: up2.archiveId,
          requestId: leaderReqId,
        });

        await new Promise((resolve) => setTimeout(resolve, 40));

        const contender = await gatedRemoveService.remove(administrator, {
          classId: fixture.classAId,
          archiveId: up2.archiveId,
          requestId: randomUUID(),
        });

        expect(contender).toMatchObject({ ok: false, error: { code: "CONFLICT" } });

        gate.resolve();
        await expect(leaderPromise).resolves.toEqual({
          ok: true,
          data: { status: "completed", archiveId: up2.archiveId },
        });
      },
    );
  });
});
