import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createArchivePreviewGetHandler } from "@/app/api/classes/[classId]/archives/[archiveId]/preview/preview-handler";
import { createArchiveHistoryService } from "@/modules/archive";
import {
  PostgresArchiveRepository,
  SeaweedFsArchiveObjectStore,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity";
import type { Administrator } from "@/modules/identity";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import {
  closeArchiveHistoryFixtures,
  sha256Hex,
  withTwoClassArchiveFixture,
} from "./archive-history-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;

describe("archive PostgreSQL and SeaweedFS integration", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    const resolved = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!resolved) throw new Error("The QA user must have an Administrator profile.");

    administrator = resolved;
  });

  afterAll(async () => {
    await closeDatabase();
    await closeArchiveHistoryFixtures();
  });

  it("AC-AR-003.05 AC-AR-004.01 reads only target class history newest-first, enforces RLS, and keeps pending deletes", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const service = createArchiveHistoryService(new PostgresArchiveRepository(store));

    await withTwoClassArchiveFixture(administrator, store, async (fixture) => {
      await expect(service.listHistory(administrator, fixture.classAId)).resolves.toEqual({
        ok: true,
        data: [],
      });

      const dhkFirstId = randomUUID();
      const dhunId = randomUUID();
      const dhkLatestId = randomUUID();
      const otherClassId = randomUUID();
      const deleteOpId = randomUUID();

      await withIdentityRlsContext(administrator.id, async (transaction) => {
        await transaction.execute(sql`
          INSERT INTO academic.arsip_dokumen (
            id, kelas_id, jenis_dokumen, object_key, file_name, file_size, file_type,
            uploaded_by, created_at
          ) VALUES
            (${dhkFirstId}, ${fixture.classAId}, 'dhk'::academic.jenis_arsip, ${`archive/${fixture.classAId}/${dhkFirstId}`}, 'DHK_1.pdf', 1024, 'application/pdf', ${administrator.id}, '2026-12-01T08:00:00Z'::timestamptz),
            (${dhunId}, ${fixture.classAId}, 'dhun'::academic.jenis_arsip, ${`archive/${fixture.classAId}/${dhunId}`}, 'DHUN_1.png', 2048, 'image/png', ${administrator.id}, '2026-12-02T08:00:00Z'::timestamptz),
            (${dhkLatestId}, ${fixture.classAId}, 'dhk'::academic.jenis_arsip, ${`archive/${fixture.classAId}/${dhkLatestId}`}, 'DHK_2.pdf', 3072, 'application/pdf', ${administrator.id}, '2026-12-03T08:00:00Z'::timestamptz),
            (${otherClassId}, ${fixture.classBId}, 'dhk'::academic.jenis_arsip, ${`archive/${fixture.classBId}/${otherClassId}`}, 'DHK_B.pdf', 4096, 'application/pdf', ${administrator.id}, '2026-12-04T08:00:00Z'::timestamptz)
        `);
        await transaction.execute(sql`
          INSERT INTO academic.arsip_operasi (
            id, kelas_id, actor_id, operation, archive_id, jenis_dokumen, object_key
          ) VALUES (
            ${deleteOpId}, ${fixture.classAId}, ${administrator.id}, 'delete', ${dhkLatestId},
            'dhk', ${`archive/${fixture.classAId}/${dhkLatestId}`}
          )
        `);
      });

      const history = await service.listHistory(administrator, fixture.classAId);

      expect(history).toMatchObject({
        ok: true,
        data: [
          { id: dhkLatestId, classId: fixture.classAId, kind: "dhk", fileName: "DHK_2.pdf" },
          { id: dhunId, classId: fixture.classAId, kind: "dhun", fileName: "DHUN_1.png" },
          { id: dhkFirstId, classId: fixture.classAId, kind: "dhk", fileName: "DHK_1.pdf" },
        ],
      });

      if (!history.ok) throw new Error("Expected archive history.");

      expect(history.data).toHaveLength(3);
      expect("objectKey" in history.data[0]).toBe(false);

      const unverified = await service.listHistory(
        { ...administrator, id: randomUUID() },
        fixture.classAId,
      );

      expect(unverified).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    });
  });

  it("AC-AR-004.01 AC-AR-004.02 streams PDF and image from SeaweedFS and refuses cross-class, pending delete, and storage outage", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const service = createArchiveHistoryService(new PostgresArchiveRepository(store));

    await withTwoClassArchiveFixture(administrator, store, async (fixture, uploadedKeys) => {
      const pdfBytes = new TextEncoder().encode("%PDF-1.7 live seaweedfs preview");
      const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01]);
      const pdfArchiveId = randomUUID();
      const pngArchiveId = randomUUID();
      const otherArchiveId = randomUUID();
      const missingBlobArchiveId = randomUUID();
      const pendingDeleteOpId = randomUUID();

      const pdfKey = `archive-preview-test/${fixture.classAId}/${pdfArchiveId}`;
      const pngKey = `archive-preview-test/${fixture.classAId}/${pngArchiveId}`;
      const otherKey = `archive-preview-test/${fixture.classBId}/${otherArchiveId}`;
      const missingBlobKey = `archive-preview-test/${fixture.classAId}/${missingBlobArchiveId}`;

      uploadedKeys.push(pdfKey, pngKey, otherKey);

      await store.put(
        pdfKey,
        new File([pdfBytes], "DHK_Kelas.pdf", { type: "application/pdf" }),
        sha256Hex(pdfBytes),
      );
      await store.put(
        pngKey,
        new File([pngBytes], "DHUN_Scan.png", { type: "image/png" }),
        sha256Hex(pngBytes),
      );
      await store.put(
        otherKey,
        new File([pdfBytes], "DHK_Other.pdf", { type: "application/pdf" }),
        sha256Hex(pdfBytes),
      );

      await withIdentityRlsContext(administrator.id, async (transaction) => {
        await transaction.execute(sql`
          INSERT INTO academic.arsip_dokumen (
            id, kelas_id, jenis_dokumen, object_key, file_name, file_size, file_type, uploaded_by
          ) VALUES
            (${pdfArchiveId}, ${fixture.classAId}, 'dhk'::academic.jenis_arsip, ${pdfKey}, 'DHK_Kelas.pdf', ${pdfBytes.byteLength}, 'application/pdf', ${administrator.id}),
            (${pngArchiveId}, ${fixture.classAId}, 'dhun'::academic.jenis_arsip, ${pngKey}, 'DHUN_Scan.png', ${pngBytes.byteLength}, 'image/png', ${administrator.id}),
            (${otherArchiveId}, ${fixture.classBId}, 'dhk'::academic.jenis_arsip, ${otherKey}, 'DHK_Other.pdf', ${pdfBytes.byteLength}, 'application/pdf', ${administrator.id}),
            (${missingBlobArchiveId}, ${fixture.classAId}, 'dhk'::academic.jenis_arsip, ${missingBlobKey}, 'DHK_Missing.pdf', 1200, 'application/pdf', ${administrator.id})
        `);
      });

      const pdfPreview = await service.openPreview(administrator, fixture.classAId, pdfArchiveId);
      expect(pdfPreview.ok).toBe(true);

      if (!pdfPreview.ok) throw new Error("Expected PDF preview stream.");

      expect(pdfPreview.data.contentType).toBe("application/pdf");
      expect(pdfPreview.data.size).toBe(pdfBytes.byteLength);
      expect(new Uint8Array(await new Response(pdfPreview.data.stream).arrayBuffer())).toEqual(
        pdfBytes,
      );

      const pngPreview = await service.openPreview(administrator, fixture.classAId, pngArchiveId);
      expect(pngPreview.ok).toBe(true);

      if (!pngPreview.ok) throw new Error("Expected PNG preview stream.");

      expect(pngPreview.data.contentType).toBe("image/png");
      expect(new Uint8Array(await new Response(pngPreview.data.stream).arrayBuffer())).toEqual(
        pngBytes,
      );

      await expect(
        service.openPreview(administrator, fixture.classAId, otherArchiveId),
      ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

      await expect(
        service.openPreview({ ...administrator, id: randomUUID() }, fixture.classAId, pdfArchiveId),
      ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

      await withIdentityRlsContext(administrator.id, async (transaction) => {
        await transaction.execute(sql`
          INSERT INTO academic.arsip_operasi (
            id, kelas_id, actor_id, operation, archive_id, jenis_dokumen, object_key
          ) VALUES (
            ${pendingDeleteOpId}, ${fixture.classAId}, ${administrator.id}, 'delete', ${pngArchiveId},
            'dhun', ${pngKey}
          )
        `);
      });

      await expect(
        service.openPreview(administrator, fixture.classAId, pngArchiveId),
      ).resolves.toMatchObject({ ok: false, error: { code: "ARCHIVE_DELETE_PENDING" } });

      await expect(
        service.openPreview(administrator, fixture.classAId, missingBlobArchiveId),
      ).resolves.toMatchObject({ ok: false, error: { code: "STORAGE_UNAVAILABLE" } });

      const unreachableService = createArchiveHistoryService(
        new PostgresArchiveRepository(
          new SeaweedFsArchiveObjectStore({
            endpoint: "http://127.0.0.1:9",
            region: "us-east-1",
            forcePathStyle: true,
            bucket: "arsip-fkg-test",
            accessKeyId: "test-key",
            secretAccessKey: "test-secret",
            requestTimeoutMs: 1_000,
          }),
        ),
      );

      await expect(
        unreachableService.openPreview(administrator, fixture.classAId, pdfArchiveId),
      ).resolves.toMatchObject({ ok: false, error: { code: "STORAGE_UNAVAILABLE" } });

      const previewHandler = createArchivePreviewGetHandler({
        authorize: async () => ({ ok: true, administrator }),
        service,
      });

      const httpResponse = await previewHandler(
        new Request(
          `http://127.0.0.1/api/classes/${fixture.classAId}/archives/${pdfArchiveId}/preview`,
        ),
        { params: Promise.resolve({ classId: fixture.classAId, archiveId: pdfArchiveId }) },
      );

      expect(httpResponse.status).toBe(200);
      expect(httpResponse.headers.get("Content-Type")).toBe("application/pdf");
      expect(httpResponse.headers.get("Content-Length")).toBe(String(pdfBytes.byteLength));
      expect(httpResponse.headers.get("Content-Disposition")).toBe(
        'inline; filename="DHK_Kelas.pdf"',
      );
      expect(httpResponse.headers.get("Cache-Control")).toBe("no-store");
      expect(httpResponse.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(new Uint8Array(await httpResponse.arrayBuffer())).toEqual(pdfBytes);

      const httpPending = await previewHandler(
        new Request(
          `http://127.0.0.1/api/classes/${fixture.classAId}/archives/${pngArchiveId}/preview`,
        ),
        { params: Promise.resolve({ classId: fixture.classAId, archiveId: pngArchiveId }) },
      );

      expect(httpPending.status).toBe(409);
      expect(httpPending.headers.get("Cache-Control")).toBe("no-store");
    });
  });
});
