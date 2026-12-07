import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createArchiveHistoryService, createArchiveUploadService } from "@/modules/archive";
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
  withTwoClassArchiveUploadFixture,
} from "./archive-upload-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;
const pdfV1 = new TextEncoder().encode("%PDF-1.7 stack failure v1 AAAA");
const pdfV2 = new TextEncoder().encode("%PDF-1.7 stack failure v2 BBBB");

describe("archive upload failure integration", () => {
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

  it("AC-AR-001.03 AC-AR-004.03 records terminal failure when SeaweedFS is unreachable, replays failure, and preserves prior history", async () => {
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

    const liveService = createArchiveUploadService(new PostgresArchiveRepository(liveStore));

    const failingService = createArchiveUploadService(
      new PostgresArchiveRepository(unreachableStore),
    );

    const historyService = createArchiveHistoryService(new PostgresArchiveRepository(liveStore));

    await withTwoClassArchiveUploadFixture(
      administrator,
      liveStore,
      9993,
      async (fixture, keys) => {
        const emptyFailReqId = randomUUID();
        const priorReqId = randomUUID();
        const priorFailReqId = randomUUID();
        keys.push(`archive/${fixture.classBId}/${priorReqId}`);

        const emptyFail = await failingService.upload(administrator, {
          classId: fixture.classAId,
          kind: "dhk",
          requestId: emptyFailReqId,
          file: new File([pdfV1], "DHK_Fail.pdf", { type: "application/pdf" }),
        });

        expect(emptyFail).toMatchObject({
          ok: true,
          data: { status: "failed", code: "STORAGE_UNAVAILABLE" },
        });

        await expect(historyService.listHistory(administrator, fixture.classAId)).resolves.toEqual({
          ok: true,
          data: [],
        });

        const replayFailed = await liveService.upload(administrator, {
          classId: fixture.classAId,
          kind: "dhk",
          requestId: emptyFailReqId,
          file: new File([pdfV1], "DHK_Fail.pdf", { type: "application/pdf" }),
        });

        expect(replayFailed).toEqual(emptyFail);

        const priorOk = await liveService.upload(administrator, {
          classId: fixture.classBId,
          kind: "dhk",
          requestId: priorReqId,
          file: new File([pdfV1], "DHK_Prior.pdf", { type: "application/pdf" }),
        });

        expect(priorOk).toMatchObject({ ok: true, data: { status: "completed" } });

        const migrationDb = getMigrationDatabase();

        const [beforeFailure] = await migrationDb`
          SELECT last_changed_at FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ${fixture.classBId}
        `;

        const failWithPrior = await failingService.upload(administrator, {
          classId: fixture.classBId,
          kind: "dhk",
          requestId: priorFailReqId,
          file: new File([pdfV2], "DHK_Fail2.pdf", { type: "application/pdf" }),
        });

        expect(failWithPrior).toMatchObject({
          ok: true,
          data: { status: "failed", code: "STORAGE_UNAVAILABLE" },
        });

        const [afterFailure] = await migrationDb`
          SELECT last_changed_at FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ${fixture.classBId}
        `;

        expect(afterFailure?.last_changed_at).toEqual(beforeFailure?.last_changed_at);

        const historyB = await historyService.listHistory(administrator, fixture.classBId);

        expect(historyB.ok && historyB.data).toHaveLength(1);
      },
    );
  });
});
