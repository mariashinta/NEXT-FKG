import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createArchiveActionHandlers } from "@/app/actions/archive-handler";
import {
  createArchiveHistoryService,
  createArchiveRemoveService,
  createArchiveUploadService,
} from "@/modules/archive";
import {
  PostgresArchiveRepository,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity";
import type { Administrator } from "@/modules/identity";
import { success } from "@/modules/shared";
import { closeDatabase } from "@/server/db/database";
import {
  closeArchiveRemoveFixtures,
  getRemoveMigrationDatabase,
  uploadCompletedArchiveFixture,
  withTwoClassArchiveRemoveFixture,
} from "./archive-remove-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;
const pdfV1 = new TextEncoder().encode("%PDF-1.7 stack remove v1 AAAA");
const pdfV2 = new TextEncoder().encode("%PDF-1.7 stack remove v2 BBBB");
const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x33]);

describe("archive remove PostgreSQL and SeaweedFS integration", () => {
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

  it("AC-AR-003.04 AC-AR-004.01 AC-AR-004.04 deletes selected archive entries via Server Action handler, updates summary timestamp, and enforces class scope and RLS", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const repository = new PostgresArchiveRepository(store);
    const uploadService = createArchiveUploadService(repository);
    const removeService = createArchiveRemoveService(repository);
    const historyService = createArchiveHistoryService(repository);
    const revalidatedPaths: string[] = [];

    const actions = createArchiveActionHandlers({
      requireAdministrator: async () => success(administrator),
      archiveService: removeService,
      revalidatePath: (path) => {
        revalidatedPaths.push(path);
      },
    });

    await withTwoClassArchiveRemoveFixture(administrator, store, 9988, async (fixture, keys) => {
      const dhk1 = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.classAId,
        kind: "dhk",
        fileName: "DHK_v1.pdf",
        fileType: "application/pdf",
        bytes: pdfV1,
      });

      const dhk2 = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.classAId,
        kind: "dhk",
        fileName: "DHK_v2.pdf",
        fileType: "application/pdf",
        bytes: pdfV2,
      });

      const dhun1 = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.classAId,
        kind: "dhun",
        fileName: "DHUN_1.png",
        fileType: "image/png",
        bytes: pngBytes,
      });

      const classBDoc = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.classBId,
        kind: "dhk",
        fileName: "DHK_ClassB.pdf",
        fileType: "application/pdf",
        bytes: pdfV1,
      });

      await expect(
        actions.removeArchive({
          classId: fixture.classAId,
          archiveId: classBDoc.archiveId,
          requestId: randomUUID(),
        }),
      ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
      await expect(store.head(classBDoc.objectKey)).resolves.not.toBeNull();
      expect(revalidatedPaths).toEqual([]);

      await expect(
        removeService.remove(
          { ...administrator, id: randomUUID() },
          { classId: fixture.classAId, archiveId: dhk1.archiveId, requestId: randomUUID() },
        ),
      ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

      const migrationDb = getRemoveMigrationDatabase();

      const [beforeDelete] = await migrationDb`
        SELECT last_changed_at FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ${fixture.classAId}
      `;

      const removeReq1 = randomUUID();

      const removed1 = await actions.removeArchive({
        classId: fixture.classAId,
        archiveId: dhk1.archiveId,
        requestId: removeReq1,
      });

      expect(removed1).toEqual({
        ok: true,
        data: { status: "completed", archiveId: dhk1.archiveId },
      });
      await expect(store.head(dhk1.objectKey)).resolves.toBeNull();
      await expect(store.head(dhk2.objectKey)).resolves.not.toBeNull();
      await expect(store.head(dhun1.objectKey)).resolves.not.toBeNull();

      const [afterFirstDelete] = await migrationDb`
        SELECT
          s.last_changed_at = op.updated_at AS matches_op,
          s.last_changed_at > ${beforeDelete?.last_changed_at} AS advanced,
          op.state AS op_state
        FROM academic.arsip_ringkasan_kelas s
        JOIN academic.arsip_operasi op ON op.id = ${removeReq1}
        WHERE s.kelas_id = ${fixture.classAId}
      `;

      expect(afterFirstDelete).toEqual({
        matches_op: true,
        advanced: true,
        op_state: "succeeded",
      });

      await actions.removeArchive({
        classId: fixture.classAId,
        archiveId: dhk2.archiveId,
        requestId: randomUUID(),
      });

      await expect(
        historyService.listHistory(administrator, fixture.classAId),
      ).resolves.toMatchObject({
        ok: true,
        data: [{ id: dhun1.archiveId, kind: "dhun" }],
      });

      const removeLastReq = randomUUID();
      await actions.removeArchive({
        classId: fixture.classAId,
        archiveId: dhun1.archiveId,
        requestId: removeLastReq,
      });

      await expect(historyService.listHistory(administrator, fixture.classAId)).resolves.toEqual({
        ok: true,
        data: [],
      });

      const [afterLastDelete] = await migrationDb`
        SELECT
          s.last_changed_at = op.updated_at AS matches_last_op,
          s.last_changed_at
        FROM academic.arsip_ringkasan_kelas s
        JOIN academic.arsip_operasi op ON op.id = ${removeLastReq}
        WHERE s.kelas_id = ${fixture.classAId}
      `;

      expect(afterLastDelete?.matches_last_op).toBe(true);
      await expect(
        historyService.getLastChangedAt(administrator, fixture.classAId),
      ).resolves.toEqual({
        ok: true,
        data: afterLastDelete?.last_changed_at.toISOString() ?? null,
      });
      await expect(
        historyService.listHistory(administrator, fixture.classBId),
      ).resolves.toMatchObject({
        ok: true,
        data: [{ id: classBDoc.archiveId }],
      });
    });
  });

  it("AC-AR-004.04 replays completed requestId, rejects conflicting reuse, and serializes concurrent deletes", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const repository = new PostgresArchiveRepository(store);
    const uploadService = createArchiveUploadService(repository);
    const removeService = createArchiveRemoveService(repository);

    await withTwoClassArchiveRemoveFixture(administrator, store, 9987, async (fixture, keys) => {
      const uploaded1 = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.classAId,
        kind: "dhk",
        fileName: "DHK_Replay1.pdf",
        fileType: "application/pdf",
        bytes: pdfV1,
      });

      const uploaded2 = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
        classId: fixture.classAId,
        kind: "dhun",
        fileName: "DHUN_Replay2.png",
        fileType: "image/png",
        bytes: pngBytes,
      });

      const deleteReqId = randomUUID();

      const [first, second] = await Promise.all([
        removeService.remove(administrator, {
          classId: fixture.classAId,
          archiveId: uploaded1.archiveId,
          requestId: deleteReqId,
        }),
        removeService.remove(administrator, {
          classId: fixture.classAId,
          archiveId: uploaded1.archiveId,
          requestId: deleteReqId,
        }),
      ]);

      expect(first).toEqual({
        ok: true,
        data: { status: "completed", archiveId: uploaded1.archiveId },
      });
      expect(second).toEqual(first);

      await expect(
        removeService.remove(administrator, {
          classId: fixture.classAId,
          archiveId: uploaded2.archiveId,
          requestId: deleteReqId,
        }),
      ).resolves.toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });

      await expect(
        removeService.remove(administrator, {
          classId: fixture.classAId,
          archiveId: uploaded2.archiveId,
          requestId: uploaded2.requestId,
        }),
      ).resolves.toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });

      await expect(
        removeService.remove(
          { ...administrator, id: randomUUID() },
          { classId: fixture.classAId, archiveId: uploaded1.archiveId, requestId: deleteReqId },
        ),
      ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    });
  });
});
