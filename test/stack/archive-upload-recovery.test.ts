import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createArchiveUploadPostHandler } from "@/app/api/classes/[classId]/archives/upload-handler";
import {
  MemoryArchiveObjectStore,
  createArchiveHistoryService,
  createArchiveUploadService,
} from "@/modules/archive";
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
  withPublicationFailureOnClass,
  withTwoClassArchiveUploadFixture,
} from "./archive-upload-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;
const pdfBytes = new TextEncoder().encode("%PDF-1.7 stack recovery payload");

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

describe("archive upload recovery, advisory locks, and HTTP handler stack integration", () => {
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

  it("AC-AR-001.03 recovers a pending upload whose SeaweedFS PUT succeeded before DB publication committed", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const uploadService = createArchiveUploadService(new PostgresArchiveRepository(store));
    const historyService = createArchiveHistoryService(new PostgresArchiveRepository(store));

    await withTwoClassArchiveUploadFixture(administrator, store, 9992, async (fixture, keys) => {
      const requestId = randomUUID();
      const archiveId = randomUUID();
      const objectKey = `archive/${fixture.classAId}/${requestId}`;
      const file = new File([pdfBytes], "DHK_Pending_Recovery.pdf", { type: "application/pdf" });

      keys.push(objectKey);

      await store.put(objectKey, file, sha256Hex(pdfBytes));

      await withIdentityRlsContext(administrator.id, async (transaction) => {
        await transaction.execute(sql`
          INSERT INTO academic.arsip_operasi (
            id, kelas_id, actor_id, operation, archive_id, jenis_dokumen, object_key,
            filename, content_type, size_bytes, content_sha256, state, last_error_code
          ) VALUES (
            ${requestId}, ${fixture.classAId}, ${administrator.id}, 'upload', ${archiveId},
            'dhk', ${objectKey}, 'DHK_Pending_Recovery.pdf', 'application/pdf',
            ${pdfBytes.byteLength}, ${sha256Hex(pdfBytes)}, 'pending', 'TIMEOUT'
          )
        `);
      });

      const recovered = await uploadService.upload(administrator, {
        classId: fixture.classAId,
        kind: "dhk",
        requestId,
        file,
      });

      expect(recovered).toEqual({
        ok: true,
        data: { status: "completed", archiveId },
      });

      await expect(
        historyService.listHistory(administrator, fixture.classAId),
      ).resolves.toMatchObject({
        ok: true,
        data: [{ id: archiveId, fileName: "DHK_Pending_Recovery.pdf" }],
      });
    });
  });

  it("AC-AR-001.03 keeps journal pending when publication fails after PUT and publishes one entry on same-ID retry (review F2)", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const uploadService = createArchiveUploadService(new PostgresArchiveRepository(store));
    const historyService = createArchiveHistoryService(new PostgresArchiveRepository(store));

    await withTwoClassArchiveUploadFixture(administrator, store, 9989, async (fixture, keys) => {
      const requestId = randomUUID();
      const objectKey = `archive/${fixture.classAId}/${requestId}`;
      const file = new File([pdfBytes], "DHK_Pub_Failure.pdf", { type: "application/pdf" });

      const input = { classId: fixture.classAId, kind: "dhk" as const, requestId, file };

      keys.push(objectKey);

      await withPublicationFailureOnClass(fixture.classAId, async () => {
        const failedPublication = await uploadService.upload(administrator, input);

        expect(failedPublication).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
      });

      const migrationDb = getMigrationDatabase();

      const [afterFailure] = await migrationDb`
        SELECT state FROM academic.arsip_operasi WHERE id = ${requestId}
      `;

      expect(afterFailure?.state).toBe("pending");
      await expect(store.head(objectKey)).resolves.toMatchObject({
        sizeBytes: pdfBytes.byteLength,
        contentSha256: sha256Hex(pdfBytes),
      });

      const retried = await uploadService.upload(administrator, input);

      expect(retried).toMatchObject({ ok: true, data: { status: "completed" } });

      const [afterRetry] = await migrationDb`
        SELECT op.state, (SELECT count(*)::int FROM academic.arsip_dokumen WHERE kelas_id = ${fixture.classAId}) AS entries
        FROM academic.arsip_operasi op WHERE op.id = ${requestId}
      `;

      expect(afterRetry).toMatchObject({ state: "succeeded", entries: 1 });

      const history = await historyService.listHistory(administrator, fixture.classAId);

      expect(history.ok && history.data).toHaveLength(1);
    });
  });

  it("AC-AR-001.01 serializes concurrent PostgreSQL uploads per requestId with pg_advisory_lock and handles ambiguous retries", async () => {
    const liveStore = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const memoryStore = new MemoryArchiveObjectStore();
    const repository = new PostgresArchiveRepository(memoryStore);
    const uploadService = createArchiveUploadService(repository);

    await withTwoClassArchiveUploadFixture(administrator, liveStore, 9991, async (fixture) => {
      const concurrentReqId = randomUUID();
      const ambiguousReqId = randomUUID();
      const file = new File([pdfBytes], "DHK_Advisory.pdf", { type: "application/pdf" });

      const gate = createDeferred();
      memoryStore.schedule("put", { gate: gate.promise });
      memoryStore.schedule("put", {
        failWith: { code: "STORAGE_UNAVAILABLE", message: "Second PUT must not execute." },
      });

      const firstPromise = uploadService.upload(administrator, {
        classId: fixture.classAId,
        kind: "dhk",
        requestId: concurrentReqId,
        file,
      });

      await new Promise((resolve) => setTimeout(resolve, 40));

      const secondPromise = uploadService.upload(administrator, {
        classId: fixture.classAId,
        kind: "dhk",
        requestId: concurrentReqId,
        file,
      });

      await new Promise((resolve) => setTimeout(resolve, 40));
      gate.resolve();

      const [first, second] = await Promise.all([firstPromise, secondPromise]);

      expect(first).toMatchObject({ ok: true, data: { status: "completed" } });
      expect(second).toEqual(first);

      const migrationDb = getMigrationDatabase();

      const [docCount] = await migrationDb`
        SELECT count(*)::int AS count FROM academic.arsip_dokumen WHERE kelas_id = ${fixture.classAId}
      `;

      expect(docCount?.count).toBe(1);

      const ambiguousStore = new MemoryArchiveObjectStore();

      const ambiguousService = createArchiveUploadService(
        new PostgresArchiveRepository(ambiguousStore),
      );

      ambiguousStore.schedule("put", {
        failWith: { code: "AMBIGUOUS", applySideEffect: true },
      });

      const pendingResult = await ambiguousService.upload(administrator, {
        classId: fixture.classAId,
        kind: "dhun",
        requestId: ambiguousReqId,
        file,
      });

      expect(pendingResult).toEqual({
        ok: true,
        data: { status: "pending", requestId: ambiguousReqId },
      });

      ambiguousStore.schedule("put", {
        failWith: {
          code: "STORAGE_UNAVAILABLE",
          message: "Should verify via head without re-PUT.",
        },
      });

      const recovered = await ambiguousService.upload(administrator, {
        classId: fixture.classAId,
        kind: "dhun",
        requestId: ambiguousReqId,
        file,
      });

      expect(recovered).toMatchObject({ ok: true, data: { status: "completed" } });
    });
  });

  it("AC-AR-001.01 AC-AR-001.02 AC-AR-002.01 serves live POST multipart uploads through the upload route handler", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const uploadService = createArchiveUploadService(new PostgresArchiveRepository(store));
    const origin = process.env.APP_ORIGIN ?? "http://127.0.0.1:3100";

    vi.stubEnv("APP_ORIGIN", origin);

    try {
      await withTwoClassArchiveUploadFixture(administrator, store, 9990, async (fixture, keys) => {
        const reqId = randomUUID();
        keys.push(`archive/${fixture.classAId}/${reqId}`);

        const handler = createArchiveUploadPostHandler({
          authorize: async () => ({ ok: true, administrator }),
          service: uploadService,
        });

        const formData = new FormData();
        formData.append("kind", "dhk");
        formData.append("requestId", reqId);
        formData.append(
          "file",
          new File([pdfBytes], "DHK_Live_HTTP.pdf", { type: "application/pdf" }),
        );

        const response = await handler(
          new Request(`${origin}/api/classes/${fixture.classAId}/archives`, {
            method: "POST",
            headers: { origin },
            body: formData,
          }),
          { params: Promise.resolve({ classId: fixture.classAId }) },
        );

        expect(response.status).toBe(201);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        await expect(response.json()).resolves.toMatchObject({
          data: { status: "completed" },
        });
      });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
