import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  createArchiveHistoryService,
  createArchiveOperationService,
  createArchiveRemoveService,
  createArchiveUploadService,
  reconcileArchiveOperations,
} from "@/modules/archive";
import {
  PostgresArchiveReconciliationStore,
  PostgresArchiveRepository,
  SeaweedFsArchiveObjectStore,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity";
import type { Administrator } from "@/modules/identity";
import { register } from "@/instrumentation";
import { stopArchiveReconciler } from "@/server/archive";
import { readArchiveReconcilerDatabaseUrl, readStackConfiguration } from "@/server/config";
import { closeDatabase } from "@/server/db/database";
import {
  closeArchiveRemoveFixtures,
  uploadCompletedArchiveFixture,
  withTwoClassArchiveRemoveFixture,
} from "./archive-remove-fixtures";
import {
  closeArchiveUploadFixtures,
  getMigrationDatabase,
  sha256Hex,
  withTwoClassArchiveUploadFixture,
} from "./archive-upload-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;
const configuration = readStackConfiguration("test");
const reconcilerUrl = readArchiveReconcilerDatabaseUrl() ?? "";
const pdfBytes = new TextEncoder().encode("%PDF-1.7 stack cleanup payload");

async function withTimeoutServer(run: (endpoint: string) => Promise<void>): Promise<void> {
  const handler = (_request: IncomingMessage, _response: ServerResponse): void => {
    // Intentionally leave requests pending until client requestTimeoutMs triggers TIMEOUT.
  };

  const server = createServer(handler);

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = z.object({ port: z.number().int().positive() }).safeParse(server.address());

  if (!address.success) {
    server.close();
    throw new Error("Expected local HTTP server address.");
  }

  try {
    await run(`http://127.0.0.1:${address.data.port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe("archive reconciliation timeout backoff, orphan cleanup, and startup resume", () => {
  beforeAll(async () => {
    if (!reconcilerUrl) {
      throw new Error("ARCHIVE_RECONCILER_DATABASE_URL is required.");
    }

    const verifiedId = await createQaAdministratorId();
    const resolved = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!resolved) throw new Error("The QA user must have an Administrator profile.");

    administrator = resolved;
  });

  afterAll(async () => {
    await stopArchiveReconciler();
    await closeDatabase();
    await closeArchiveUploadFixtures();
    await closeArchiveRemoveFixtures();
  });

  it("AC-AR-001.03 AC-AR-003.04 AC-AR-004.04 AC-UMUM.03 handles timeout backoff, unverified delete survival, upload expiry, and late-PUT orphan cleanup in SeaweedFS", async () => {
    const liveStore = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const liveRepository = new PostgresArchiveRepository(liveStore);
    const uploadService = createArchiveUploadService(liveRepository);
    const historyService = createArchiveHistoryService(liveRepository);
    const operationService = createArchiveOperationService(liveRepository);

    await withTwoClassArchiveRemoveFixture(
      administrator,
      liveStore,
      9978,
      async (fixture, keys) => {
        const keepEntry = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
          classId: fixture.classAId,
          kind: "dhk",
          fileName: "DHK_Keep.pdf",
          fileType: "application/pdf",
          bytes: pdfBytes,
        });

        const migrationDb = getMigrationDatabase();

        const [beforeFailure] = await migrationDb`
          SELECT last_changed_at FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ${fixture.classAId}
        `;

        const timeoutUploadId = randomUUID();
        const timeoutDeleteId = randomUUID();
        const orphanKey = `archive/${fixture.classAId}/${timeoutUploadId}`;
        keys.push(orphanKey);

        await withTimeoutServer(async (timeoutEndpoint) => {
          const timeoutStore = new SeaweedFsArchiveObjectStore({
            endpoint: timeoutEndpoint,
            region: configuration.s3Region,
            forcePathStyle: configuration.s3ForcePathStyle,
            bucket: configuration.s3Bucket,
            accessKeyId: configuration.s3AccessKeyId,
            secretAccessKey: configuration.s3SecretAccessKey,
            requestTimeoutMs: 120,
          });

          const timeoutRepository = new PostgresArchiveRepository(timeoutStore);
          const timeoutUploadSvc = createArchiveUploadService(timeoutRepository);
          const timeoutRemoveSvc = createArchiveRemoveService(timeoutRepository);

          await expect(
            timeoutUploadSvc.upload(administrator, {
              classId: fixture.classAId,
              kind: "dhun",
              requestId: timeoutUploadId,
              file: new File([pdfBytes], "DHUN_Timeout.pdf", { type: "application/pdf" }),
            }),
          ).resolves.toEqual({ ok: true, data: { status: "pending", requestId: timeoutUploadId } });

          await expect(
            timeoutRemoveSvc.remove(administrator, {
              classId: fixture.classAId,
              archiveId: keepEntry.archiveId,
              requestId: timeoutDeleteId,
            }),
          ).resolves.toEqual({ ok: true, data: { status: "pending", requestId: timeoutDeleteId } });

          const reconcilerStore = new PostgresArchiveReconciliationStore(reconcilerUrl);

          try {
            const firstTime = new Date(Date.now() + 35_000);

            const backoffSummary = await reconcileArchiveOperations(reconcilerStore, timeoutStore, {
              now: () => firstTime,
              policy: { baseRetryDelayMs: 30_000, maxRetryDelayMs: 960_000 },
            });

            expect(backoffSummary).toMatchObject({ pendingProcessed: 2, rescheduled: 2 });

            const [afterBackoff] = await migrationDb`
              SELECT last_changed_at FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ${fixture.classAId}
            `;

            expect(afterBackoff?.last_changed_at).toEqual(beforeFailure?.last_changed_at);

            const expiredSummary = await reconcileArchiveOperations(reconcilerStore, timeoutStore, {
              now: () => new Date(firstTime.getTime() + 4_000_000),
              policy: { maxPendingDurationMs: 3_600_000, latePutGraceMs: 60_000 },
            });

            expect(expiredSummary).toMatchObject({
              pendingProcessed: 2,
              rescheduled: 1,
              failed: 1,
            });
          } finally {
            await reconcilerStore.close();
          }
        });

        await expect(
          operationService.getOperation(administrator, fixture.classAId, timeoutUploadId),
        ).resolves.toMatchObject({
          ok: true,
          data: { status: "failed", code: "STORAGE_UNAVAILABLE" },
        });
        await expect(
          operationService.getOperation(administrator, fixture.classAId, timeoutDeleteId),
        ).resolves.toMatchObject({
          ok: true,
          data: { status: "pending" },
        });
        await expect(
          historyService.openPreview(administrator, fixture.classAId, keepEntry.archiveId),
        ).resolves.toMatchObject({
          ok: false,
          error: { code: "ARCHIVE_DELETE_PENDING" },
        });

        await liveStore.put(
          orphanKey,
          new File([pdfBytes], "DHUN_LatePut.pdf", { type: "application/pdf" }),
          sha256Hex(pdfBytes),
        );

        const cleanupStore = new PostgresArchiveReconciliationStore(reconcilerUrl);

        try {
          const cleaned = await reconcileArchiveOperations(cleanupStore, liveStore, {
            now: () => new Date(Date.now() + 5_000_000),
            policy: { latePutGraceMs: 60_000 },
          });

          expect(cleaned.succeeded).toBeGreaterThanOrEqual(1);
          expect(cleaned.orphansCleaned).toBeGreaterThanOrEqual(1);
        } finally {
          await cleanupStore.close();
        }

        await expect(
          operationService.getOperation(administrator, fixture.classAId, timeoutDeleteId),
        ).resolves.toEqual({
          ok: true,
          data: { status: "completed", archiveId: keepEntry.archiveId },
        });
        await expect(liveStore.head(orphanKey)).resolves.toBeNull();
        await expect(liveStore.head(keepEntry.objectKey)).resolves.toBeNull();
      },
    );
  });

  it("AC-AR-001.03 resumes due pending uploads on Next.js server startup via instrumentation register()", async () => {
    const liveStore = createSeaweedFsArchiveObjectStoreFromEnvironment();

    const operationService = createArchiveOperationService(
      new PostgresArchiveRepository(liveStore),
    );

    await withTwoClassArchiveUploadFixture(
      administrator,
      liveStore,
      9979,
      async (fixture, keys) => {
        const requestId = randomUUID();
        const archiveId = randomUUID();
        const objectKey = `archive/${fixture.classAId}/${requestId}`;
        keys.push(objectKey);

        await liveStore.put(
          objectKey,
          new File([pdfBytes], "DHK_StartupResume.pdf", { type: "application/pdf" }),
          sha256Hex(pdfBytes),
        );

        const migrationDb = getMigrationDatabase();

        await migrationDb`
        INSERT INTO academic.arsip_operasi (
          id, kelas_id, actor_id, operation, archive_id, jenis_dokumen, object_key,
          filename, content_type, size_bytes, content_sha256, state, last_error_code, next_attempt_at
        ) VALUES (
          ${requestId}, ${fixture.classAId}, ${administrator.id}, 'upload', ${archiveId},
          'dhk', ${objectKey}, 'DHK_StartupResume.pdf', 'application/pdf',
          ${pdfBytes.byteLength}, ${sha256Hex(pdfBytes)}, 'pending', 'TIMEOUT', now() - interval '5 seconds'
        )
      `;

        vi.stubEnv("NEXT_RUNTIME", "nodejs");

        try {
          await register();

          const deadline = Date.now() + 5_000;
          let resolvedStatus = "pending";

          while (Date.now() < deadline) {
            const current = await operationService.getOperation(
              administrator,
              fixture.classAId,
              requestId,
            );

            if (current.ok && current.data.status === "completed") {
              resolvedStatus = "completed";
              break;
            }

            await new Promise((resolve) => setTimeout(resolve, 50));
          }

          expect(resolvedStatus).toBe("completed");
        } finally {
          await stopArchiveReconciler();
          vi.unstubAllEnvs();
        }
      },
    );
  });
});
