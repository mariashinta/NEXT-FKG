import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createArchiveOperationService,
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
  closeArchiveUploadFixtures,
  getMigrationDatabase,
  sha256Hex,
  withPublicationFailureOnClass,
  withTwoClassArchiveUploadFixture,
} from "./archive-upload-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;
const pdfBytes = new TextEncoder().encode("%PDF-1.7 operation read stack payload");

describe("archive getOperation PostgreSQL integration", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    const resolved = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!resolved) throw new Error("The QA user must have an Administrator profile.");

    administrator = resolved;
  });

  afterAll(async () => {
    await closeDatabase();
    await closeArchiveUploadFixtures();
  });

  it("AC-AR-001.03 AC-AR-004.04 AC-UMUM.03 reads pending, completed, and failed outcomes across restarts by class and actor without storage calls", async () => {
    const liveStore = createSeaweedFsArchiveObjectStoreFromEnvironment();

    const unreachableStore = new SeaweedFsArchiveObjectStore({
      endpoint: "http://127.0.0.1:9",
      region: "us-east-1",
      forcePathStyle: true,
      bucket: "arsip-fkg-test",
      accessKeyId: "test-key",
      secretAccessKey: "test-secret",
      requestTimeoutMs: 500,
    });

    const uploadService = createArchiveUploadService(new PostgresArchiveRepository(liveStore));

    const failingUploadService = createArchiveUploadService(
      new PostgresArchiveRepository(unreachableStore),
    );

    const removeService = createArchiveRemoveService(new PostgresArchiveRepository(liveStore));

    await withTwoClassArchiveUploadFixture(
      administrator,
      liveStore,
      9975,
      async (fixture, keys) => {
        const completedReqId = randomUUID();
        const failedReqId = randomUUID();
        const pendingReqId = randomUUID();
        const deleteReqId = randomUUID();

        keys.push(
          `archive/${fixture.classAId}/${completedReqId}`,
          `archive/${fixture.classAId}/${pendingReqId}`,
        );

        const completedUpload = await uploadService.upload(administrator, {
          classId: fixture.classAId,
          kind: "dhk",
          requestId: completedReqId,
          file: new File([pdfBytes], "DHK_Completed.pdf", { type: "application/pdf" }),
        });

        expect(completedUpload).toMatchObject({ ok: true, data: { status: "completed" } });

        if (!completedUpload.ok || completedUpload.data.status !== "completed") {
          throw new Error("Expected completed upload fixture.");
        }

        const failedUpload = await failingUploadService.upload(administrator, {
          classId: fixture.classAId,
          kind: "dhun",
          requestId: failedReqId,
          file: new File([pdfBytes], "DHUN_Failed.pdf", { type: "application/pdf" }),
        });

        expect(failedUpload).toMatchObject({
          ok: true,
          data: { status: "failed", code: "STORAGE_UNAVAILABLE" },
        });

        await withPublicationFailureOnClass(fixture.classAId, async () => {
          const pubFail = await uploadService.upload(administrator, {
            classId: fixture.classAId,
            kind: "dhk",
            requestId: pendingReqId,
            file: new File([pdfBytes], "DHK_Pending.pdf", { type: "application/pdf" }),
          });

          expect(pubFail).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
        });

        const deleteDone = await removeService.remove(administrator, {
          classId: fixture.classAId,
          archiveId: completedUpload.data.archiveId,
          requestId: deleteReqId,
        });

        expect(deleteDone).toEqual({
          ok: true,
          data: { status: "completed", archiveId: completedUpload.data.archiveId },
        });

        const restartedOperationService = createArchiveOperationService(
          new PostgresArchiveRepository(unreachableStore),
        );

        await expect(
          restartedOperationService.getOperation(administrator, fixture.classAId, completedReqId),
        ).resolves.toEqual({
          ok: true,
          data: { status: "completed", archiveId: completedUpload.data.archiveId },
        });

        await expect(
          restartedOperationService.getOperation(administrator, fixture.classAId, deleteReqId),
        ).resolves.toEqual({
          ok: true,
          data: { status: "completed", archiveId: completedUpload.data.archiveId },
        });

        await expect(
          restartedOperationService.getOperation(administrator, fixture.classAId, failedReqId),
        ).resolves.toMatchObject({
          ok: true,
          data: {
            status: "failed",
            code: "STORAGE_UNAVAILABLE",
            message: expect.stringContaining("Mulai unggahan baru"),
          },
        });

        await expect(
          restartedOperationService.getOperation(administrator, fixture.classAId, pendingReqId),
        ).resolves.toEqual({
          ok: true,
          data: { status: "pending", requestId: pendingReqId },
        });

        await expect(
          restartedOperationService.getOperation(administrator, fixture.classBId, completedReqId),
        ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

        const otherActorReqId = randomUUID();
        const migrationDb = getMigrationDatabase();

        await migrationDb`
          INSERT INTO academic.arsip_operasi (
            id, kelas_id, actor_id, operation, archive_id, jenis_dokumen, object_key,
            filename, content_type, size_bytes, content_sha256, state
          ) VALUES (
            ${otherActorReqId}, ${fixture.classAId}, NULL, 'upload', ${randomUUID()},
            'dhk', ${`archive/${fixture.classAId}/${otherActorReqId}`}, 'DHK_OtherActor.pdf',
            'application/pdf', ${pdfBytes.byteLength}, ${sha256Hex(pdfBytes)}, 'succeeded'
          )
        `;

        await expect(
          restartedOperationService.getOperation(administrator, fixture.classAId, otherActorReqId),
        ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

        await expect(
          restartedOperationService.getOperation(
            { ...administrator, id: randomUUID() },
            fixture.classAId,
            completedReqId,
          ),
        ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
      },
    );
  });
});
