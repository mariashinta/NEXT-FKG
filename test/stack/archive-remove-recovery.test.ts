import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import {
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
import { readStackConfiguration } from "@/server/config";
import { closeDatabase } from "@/server/db/database";
import {
  closeArchiveRemoveFixtures,
  getRemoveMigrationDatabase,
  uploadCompletedArchiveFixture,
  withPausedDeleteCommitOnArchive,
  withTwoClassArchiveRemoveFixture,
} from "./archive-remove-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;
const configuration = readStackConfiguration("test");
const pdfBytes = new TextEncoder().encode("%PDF-1.7 stack remove recovery payload");

async function withSimulatedDelete503Server(
  objectKey: string,
  run: (endpoint: string) => Promise<void>,
): Promise<void> {
  let deleted = false;

  const handler = (request: IncomingMessage, response: ServerResponse): void => {
    const pathname = new URL(request.url ?? "/", "http://127.0.0.1").pathname;

    const isBucket =
      pathname === `/${configuration.s3Bucket}` || pathname === `/${configuration.s3Bucket}/`;

    const isObject = pathname === `/${configuration.s3Bucket}/${objectKey}`;

    if (request.method === "DELETE" && isObject) {
      deleted = true;
      response.statusCode = 503;
      response.end();

      return;
    }

    if (request.method === "HEAD" && isObject) {
      response.statusCode = deleted ? 404 : 200;
      response.setHeader("content-length", String(pdfBytes.byteLength));
      response.end();

      return;
    }

    response.statusCode = isBucket ? 200 : 404;
    response.end();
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

describe("archive remove 503 ambiguity and concurrent timestamp ordering", () => {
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

  it("AC-AR-004.01 AC-AR-004.04 keeps delete pending when storage removes object before returning 503 and completes on same-ID retry", async () => {
    const liveStore = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const uploadService = createArchiveUploadService(new PostgresArchiveRepository(liveStore));
    const historyService = createArchiveHistoryService(new PostgresArchiveRepository(liveStore));

    await withTwoClassArchiveRemoveFixture(
      administrator,
      liveStore,
      9984,
      async (fixture, keys) => {
        const uploaded = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
          classId: fixture.classAId,
          kind: "dhk",
          fileName: "DHK_503.pdf",
          fileType: "application/pdf",
          bytes: pdfBytes,
        });

        await withSimulatedDelete503Server(uploaded.objectKey, async (endpoint) => {
          const simulatedStore = new SeaweedFsArchiveObjectStore({
            endpoint,
            region: configuration.s3Region,
            forcePathStyle: configuration.s3ForcePathStyle,
            bucket: configuration.s3Bucket,
            accessKeyId: configuration.s3AccessKeyId,
            secretAccessKey: configuration.s3SecretAccessKey,
            requestTimeoutMs: 2_000,
          });

          const removeService = createArchiveRemoveService(
            new PostgresArchiveRepository(simulatedStore),
          );

          const requestId = randomUUID();

          const first = await removeService.remove(administrator, {
            classId: fixture.classAId,
            archiveId: uploaded.archiveId,
            requestId,
          });

          expect(first).toEqual({
            ok: true,
            data: { status: "pending", requestId },
          });
          await expect(
            historyService.openPreview(administrator, fixture.classAId, uploaded.archiveId),
          ).resolves.toMatchObject({ ok: false, error: { code: "ARCHIVE_DELETE_PENDING" } });

          const retry = await removeService.remove(administrator, {
            classId: fixture.classAId,
            archiveId: uploaded.archiveId,
            requestId,
          });

          expect(retry).toEqual({
            ok: true,
            data: { status: "completed", archiveId: uploaded.archiveId },
          });
          await expect(
            historyService.listHistory(administrator, fixture.classAId),
          ).resolves.toEqual({
            ok: true,
            data: [],
          });
        });
      },
    );
  });

  it("AC-AR-003.04 AC-AR-004.04 preserves the newer class summary timestamp when an older concurrent delete commits second", async () => {
    const liveStore = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const repository = new PostgresArchiveRepository(liveStore);
    const uploadService = createArchiveUploadService(repository);
    const removeService = createArchiveRemoveService(repository);

    await withTwoClassArchiveRemoveFixture(
      administrator,
      liveStore,
      9983,
      async (fixture, keys) => {
        const olderEntry = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
          classId: fixture.classAId,
          kind: "dhk",
          fileName: "DHK_Older.pdf",
          fileType: "application/pdf",
          bytes: pdfBytes,
        });

        const newerEntry = await uploadCompletedArchiveFixture(uploadService, administrator, keys, {
          classId: fixture.classAId,
          kind: "dhun",
          fileName: "DHUN_Newer.pdf",
          fileType: "application/pdf",
          bytes: pdfBytes,
        });

        const olderReqId = randomUUID();
        const newerReqId = randomUUID();

        await withPausedDeleteCommitOnArchive(olderEntry.archiveId, async (controls) => {
          const olderPromise = removeService.remove(administrator, {
            classId: fixture.classAId,
            archiveId: olderEntry.archiveId,
            requestId: olderReqId,
          });

          await controls.waitUntilBlocked();
          await new Promise((resolveDelay) => setTimeout(resolveDelay, 20));

          const newerResult = await removeService.remove(administrator, {
            classId: fixture.classAId,
            archiveId: newerEntry.archiveId,
            requestId: newerReqId,
          });

          expect(newerResult).toEqual({
            ok: true,
            data: { status: "completed", archiveId: newerEntry.archiveId },
          });

          await controls.release();

          await expect(olderPromise).resolves.toEqual({
            ok: true,
            data: { status: "completed", archiveId: olderEntry.archiveId },
          });
        });

        const migrationDb = getRemoveMigrationDatabase();

        const [timestamps] = await migrationDb`
        SELECT
          s.last_changed_at = newer_op.updated_at AS preserved_newer,
          older_op.updated_at < newer_op.updated_at AS older_started_first
        FROM academic.arsip_ringkasan_kelas s
        JOIN academic.arsip_operasi older_op ON older_op.id = ${olderReqId}
        JOIN academic.arsip_operasi newer_op ON newer_op.id = ${newerReqId}
        WHERE s.kelas_id = ${fixture.classAId}
      `;

        expect(timestamps).toEqual({
          preserved_newer: true,
          older_started_first: true,
        });
      },
    );
  });
});
