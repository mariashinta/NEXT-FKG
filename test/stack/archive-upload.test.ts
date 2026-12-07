import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createArchiveHistoryService, createArchiveUploadService } from "@/modules/archive";
import {
  PostgresArchiveRepository,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity";
import type { Administrator } from "@/modules/identity";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import {
  closeArchiveUploadFixtures,
  getMigrationDatabase,
  sha256Hex,
  withTwoClassArchiveUploadFixture,
} from "./archive-upload-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;
const pdfV1 = new TextEncoder().encode("%PDF-1.7 stack upload v1 AAAA");
const pdfV1Alt = new TextEncoder().encode("%PDF-1.7 stack upload v1 BBBB");
const pdfV2 = new TextEncoder().encode("%PDF-1.7 stack upload v2 CCCC");
const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x22]);

describe("archive upload PostgreSQL and SeaweedFS integration", () => {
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

  it("AC-AR-001.01 AC-AR-001.04 AC-AR-002.01 AC-AR-002.03 AC-AR-002.04 AC-AR-003.04 AC-AR-004.03 persists versioned DHK/DHUN uploads, syncs summary timestamp, and enforces RLS", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const repository = new PostgresArchiveRepository(store);
    const uploadService = createArchiveUploadService(repository);
    const historyService = createArchiveHistoryService(repository);

    await withTwoClassArchiveUploadFixture(administrator, store, 9994, async (fixture, keys) => {
      const reqDhk1 = randomUUID();
      const reqDhun1 = randomUUID();
      const reqDhk2 = randomUUID();

      keys.push(
        `archive/${fixture.classAId}/${reqDhk1}`,
        `archive/${fixture.classAId}/${reqDhun1}`,
        `archive/${fixture.classAId}/${reqDhk2}`,
      );

      const dhk1 = await uploadService.upload(administrator, {
        classId: fixture.classAId,
        kind: "dhk",
        requestId: reqDhk1,
        file: new File([pdfV1], "../../scan\\DHK_v1.pdf", { type: "application/pdf" }),
      });

      expect(dhk1).toMatchObject({ ok: true, data: { status: "completed" } });

      if (!dhk1.ok || dhk1.data.status !== "completed") {
        throw new Error("Expected first DHK upload to complete.");
      }

      const dhun1 = await uploadService.upload(administrator, {
        classId: fixture.classAId,
        kind: "dhun",
        requestId: reqDhun1,
        file: new File([pngBytes], "DHUN_UTS.png", { type: "image/png" }),
      });

      expect(dhun1).toMatchObject({ ok: true, data: { status: "completed" } });

      const dhk2 = await uploadService.upload(administrator, {
        classId: fixture.classAId,
        kind: "dhk",
        requestId: reqDhk2,
        file: new File([pdfV2], "DHK_v2.pdf", { type: "application/pdf" }),
      });

      expect(dhk2).toMatchObject({ ok: true, data: { status: "completed" } });

      if (
        !dhun1.ok ||
        dhun1.data.status !== "completed" ||
        !dhk2.ok ||
        dhk2.data.status !== "completed"
      ) {
        throw new Error("Expected DHUN and DHK v2 uploads to complete.");
      }

      const historyA = await historyService.listHistory(administrator, fixture.classAId);

      expect(historyA).toMatchObject({
        ok: true,
        data: [
          { id: dhk2.data.archiveId, kind: "dhk", fileName: "DHK_v2.pdf" },
          { id: dhun1.data.archiveId, kind: "dhun", fileName: "DHUN_UTS.png" },
          { id: dhk1.data.archiveId, kind: "dhk", fileName: "DHK_v1.pdf" },
        ],
      });
      await expect(historyService.listHistory(administrator, fixture.classBId)).resolves.toEqual({
        ok: true,
        data: [],
      });

      const oldPreview = await historyService.openPreview(
        administrator,
        fixture.classAId,
        dhk1.data.archiveId,
      );

      if (!oldPreview.ok) throw new Error("Expected old version to stay previewable.");

      expect(new Uint8Array(await new Response(oldPreview.data.stream).arrayBuffer())).toEqual(
        pdfV1,
      );

      await expect(store.head(`archive/${fixture.classAId}/${reqDhk1}`)).resolves.toEqual({
        sizeBytes: pdfV1.byteLength,
        contentSha256: sha256Hex(pdfV1),
        contentType: "application/pdf",
      });

      const migrationDb = getMigrationDatabase();

      const [summarySync] = await migrationDb`
        SELECT
          s.last_changed_at = d.created_at AS matches_latest,
          op.state AS op_state,
          op.content_sha256 AS op_sha
        FROM academic.arsip_ringkasan_kelas s
        JOIN academic.arsip_dokumen d ON d.id = ${dhk2.data.archiveId}
        JOIN academic.arsip_operasi op ON op.id = ${reqDhk2}
        WHERE s.kelas_id = ${fixture.classAId}
      `;

      expect(summarySync).toEqual({
        matches_latest: true,
        op_state: "succeeded",
        op_sha: sha256Hex(pdfV2),
      });

      const unverified = await uploadService.upload(
        { ...administrator, id: randomUUID() },
        {
          classId: fixture.classAId,
          kind: "dhk",
          requestId: randomUUID(),
          file: new File([pdfV1], "Unauthorized.pdf", { type: "application/pdf" }),
        },
      );

      expect(unverified).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    });
  });

  it("AC-AR-001.01 AC-AR-001.02 AC-AR-002.02 replays completed requestId, rejects conflicting reuse, and leaves no artifacts on invalid input", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const uploadService = createArchiveUploadService(new PostgresArchiveRepository(store));

    await withTwoClassArchiveUploadFixture(administrator, store, 9995, async (fixture, keys) => {
      const reqId = randomUUID();
      const deleteOpId = randomUUID();
      const invalidReqId = randomUUID();
      const key = `archive/${fixture.classAId}/${reqId}`;
      keys.push(key);

      const file = new File([pdfV1], "DHK_Replay.pdf", { type: "application/pdf" });

      const first = await uploadService.upload(administrator, {
        classId: fixture.classAId,
        kind: "dhk",
        requestId: reqId,
        file,
      });

      if (!first.ok || first.data.status !== "completed") {
        throw new Error("Expected initial upload to succeed.");
      }

      const uploadedArchiveId = first.data.archiveId;

      const replay = await uploadService.upload(administrator, {
        classId: fixture.classAId,
        kind: "dhk",
        requestId: reqId,
        file,
      });

      expect(replay).toEqual(first);

      const migrationDb = getMigrationDatabase();

      const [counts] = await migrationDb`
        SELECT count(*)::int AS count FROM academic.arsip_dokumen WHERE kelas_id = ${fixture.classAId}
      `;

      expect(counts?.count).toBe(1);

      await expect(
        uploadService.upload(administrator, {
          classId: fixture.classAId,
          kind: "dhk",
          requestId: reqId,
          file: new File([pdfV1Alt], "DHK_Replay.pdf", { type: "application/pdf" }),
        }),
      ).resolves.toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });

      await expect(
        uploadService.upload(administrator, {
          classId: fixture.classAId,
          kind: "dhun",
          requestId: reqId,
          file,
        }),
      ).resolves.toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });

      await expect(
        uploadService.upload(administrator, {
          classId: fixture.classBId,
          kind: "dhk",
          requestId: reqId,
          file,
        }),
      ).resolves.toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });

      await withIdentityRlsContext(administrator.id, async (transaction) => {
        await transaction.execute(sql`
          INSERT INTO academic.arsip_operasi (
            id, kelas_id, actor_id, operation, archive_id, jenis_dokumen, object_key
          ) VALUES (
            ${deleteOpId}, ${fixture.classAId}, ${administrator.id}, 'delete',
            ${uploadedArchiveId}, 'dhk', ${key}
          )
        `);
      });

      await expect(
        uploadService.upload(administrator, {
          classId: fixture.classAId,
          kind: "dhk",
          requestId: deleteOpId,
          file,
        }),
      ).resolves.toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });

      await expect(
        uploadService.upload(administrator, {
          classId: fixture.classAId,
          kind: "dhk",
          requestId: invalidReqId,
          file: new File([pngBytes], "disguised.pdf", { type: "application/pdf" }),
        }),
      ).resolves.toMatchObject({ ok: false, error: { code: "UNSUPPORTED_FILE_TYPE" } });

      const [invalidOps] = await migrationDb`
        SELECT count(*)::int AS count FROM academic.arsip_operasi WHERE id = ${invalidReqId}
      `;

      expect(invalidOps?.count).toBe(0);
    });
  });
});
