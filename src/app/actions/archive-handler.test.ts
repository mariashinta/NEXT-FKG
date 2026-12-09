import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
  createArchiveOperationService,
  createArchiveRemoveService,
  createArchiveService,
} from "@/modules/archive";
import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import {
  createArchiveActionHandlers,
  createArchiveOperationHandler,
  createArchiveSnapshotHandler,
} from "./archive-handler";

const classId = "bcd15fab-903c-4a44-9d90-bef74919953c";
const archiveId = "19840597-731b-4ed2-b025-34e449ae334a";
const requestId = "33333333-3333-4333-8333-333333333333";
const pdfBytes = new TextEncoder().encode("%PDF-1.7 action delete payload");

const admin: Administrator = {
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
};

async function createTestHarness(identity: Result<Administrator> = success(admin)) {
  const revalidatedPaths: string[] = [];
  let removeCalls = 0;
  let operationCalls = 0;
  let snapshotCalls = 0;

  const objectStore = new MemoryArchiveObjectStore();
  const objectKey = `archive/${classId}/op-1`;

  await objectStore.put(
    objectKey,
    new File([pdfBytes], "DHK_Action.pdf", { type: "application/pdf" }),
    createHash("sha256").update(pdfBytes).digest("hex"),
  );

  const repository = new MemoryArchiveRepository({
    classes: [{ id: classId }],
    entries: [
      {
        id: archiveId,
        classId,
        kind: "dhk",
        fileName: "DHK_Action.pdf",
        fileSize: pdfBytes.byteLength,
        fileType: "application/pdf",
        uploadedBy: admin.id,
        createdAt: "2026-12-01T08:00:00.000Z",
        objectKey,
      },
    ],
    objectStore,
  });

  const baseService = createArchiveRemoveService(repository);
  const operationService = createArchiveOperationService(repository);
  const historyService = createArchiveService(repository);

  const handlers = createArchiveActionHandlers({
    async requireAdministrator() {
      return identity;
    },
    archiveService: {
      async remove(actor, input) {
        removeCalls += 1;

        return baseService.remove(actor, input);
      },
    },
    revalidatePath(path) {
      revalidatedPaths.push(path);
    },
  });

  const operationHandlers = createArchiveOperationHandler({
    async requireAdministrator() {
      return identity;
    },
    archiveService: {
      async getOperation(actor, targetClassId, targetRequestId) {
        operationCalls += 1;

        return operationService.getOperation(actor, targetClassId, targetRequestId);
      },
    },
  });

  const snapshotHandlers = createArchiveSnapshotHandler({
    async requireAdministrator() {
      return identity;
    },
    archiveService: {
      async listHistory(actor, targetClassId) {
        snapshotCalls += 1;

        return historyService.listHistory(actor, targetClassId);
      },
      async getLastChangedAt(actor, targetClassId) {
        return historyService.getLastChangedAt(actor, targetClassId);
      },
    },
    revalidatePath(path) {
      revalidatedPaths.push(path);
    },
  });

  return {
    handlers,
    operationHandlers,
    snapshotHandlers,
    objectStore,
    historyService,
    revalidatedPaths,
    removeCalls: () => removeCalls,
    operationCalls: () => operationCalls,
    snapshotCalls: () => snapshotCalls,
  };
}

describe("archive action handlers", () => {
  it("SEC-01 refuses unauthenticated requests before calling the archive service or revalidating", async () => {
    const unauthorized = failure<Administrator>("UNAUTHENTICATED", "Sesi tidak sah.");
    const harness = await createTestHarness(unauthorized);

    const result = await harness.handlers.removeArchive({ classId, archiveId, requestId });

    expect(result).toEqual(unauthorized);
    expect(harness.removeCalls()).toBe(0);
    expect(harness.revalidatedPaths).toEqual([]);
  });

  it("AC-AR-003.04 AC-AR-004.01 AC-AR-004.04 removes the entry with verified actor and revalidates archive views on completion", async () => {
    const harness = await createTestHarness();

    const result = await harness.handlers.removeArchive({
      classId: classId.toUpperCase(),
      archiveId,
      requestId,
    });

    expect(result).toEqual({
      ok: true,
      data: { status: "completed", archiveId },
    });
    expect(harness.revalidatedPaths).toEqual([
      `/kelas/${classId}`,
      `/kelas/${classId}/arsip`,
      "/arsip/verifikasi",
      "/dashboard",
    ]);
    await expect(harness.historyService.listHistory(admin, classId)).resolves.toEqual({
      ok: true,
      data: [],
    });
  });

  it("AC-AR-004.04 skips path revalidation when removal is pending, failed, or rejected", async () => {
    const harness = await createTestHarness();

    harness.objectStore.schedule("delete", { failWith: { code: "TIMEOUT" } });
    const pendingResult = await harness.handlers.removeArchive({ classId, archiveId, requestId });

    expect(pendingResult).toEqual({
      ok: true,
      data: { status: "pending", requestId },
    });
    expect(harness.revalidatedPaths).toEqual([]);

    const conflictResult = await harness.handlers.removeArchive({
      classId,
      archiveId,
      requestId: "44444444-4444-4444-8444-444444444444",
    });

    expect(conflictResult).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    expect(harness.revalidatedPaths).toEqual([]);

    const secondHarness = await createTestHarness();
    secondHarness.objectStore.schedule("delete", {
      failWith: { code: "STORAGE_UNAVAILABLE" },
    });

    const failedResult = await secondHarness.handlers.removeArchive({
      classId,
      archiveId,
      requestId: "55555555-5555-4555-8555-555555555555",
    });

    expect(failedResult).toMatchObject({
      ok: true,
      data: { status: "failed", code: "STORAGE_UNAVAILABLE" },
    });
    expect(secondHarness.revalidatedPaths).toEqual([]);
  });

  it("SEC-01 AC-AR-001.03 AC-AR-004.04 verifies administrator session and reads operation outcome via getArchiveOperation", async () => {
    const unauthorized = failure<Administrator>("UNAUTHENTICATED", "Sesi tidak sah.");
    const unauthHarness = await createTestHarness(unauthorized);

    await expect(
      unauthHarness.operationHandlers.getArchiveOperation(classId, requestId),
    ).resolves.toEqual(unauthorized);
    expect(unauthHarness.operationCalls()).toBe(0);

    const harness = await createTestHarness();
    const removed = await harness.handlers.removeArchive({ classId, archiveId, requestId });

    expect(removed).toEqual({ ok: true, data: { status: "completed", archiveId } });
    harness.revalidatedPaths.length = 0;

    const status = await harness.operationHandlers.getArchiveOperation(
      classId.toUpperCase(),
      requestId.toUpperCase(),
    );

    expect(status).toEqual({ ok: true, data: { status: "completed", archiveId } });
    expect(harness.revalidatedPaths).toEqual([]);
  });

  it("SEC-01 AC-AR-003.04 AC-AR-003.05 AC-AR-005.03 AC-UMUM.02 verifies administrator session, loads refreshed class archive snapshot, and revalidates archive views", async () => {
    const unauthorized = failure<Administrator>("UNAUTHENTICATED", "Sesi tidak sah.");
    const unauthHarness = await createTestHarness(unauthorized);

    await expect(unauthHarness.snapshotHandlers.getClassArchiveSnapshot(classId)).resolves.toEqual(
      unauthorized,
    );
    expect(unauthHarness.snapshotCalls()).toBe(0);
    expect(unauthHarness.revalidatedPaths).toEqual([]);

    const harness = await createTestHarness();
    const snapshot = await harness.snapshotHandlers.getClassArchiveSnapshot(classId.toUpperCase());

    expect(snapshot).toMatchObject({
      ok: true,
      data: {
        entries: [
          {
            id: archiveId,
            classId,
            kind: "dhk",
            fileName: "DHK_Action.pdf",
          },
        ],
        lastChangedAt: "2026-12-01T08:00:00.000Z",
      },
    });
    expect(harness.revalidatedPaths).toEqual([
      `/kelas/${classId}`,
      `/kelas/${classId}/arsip`,
      "/arsip/verifikasi",
      "/dashboard",
    ]);

    harness.revalidatedPaths.length = 0;
    await expect(
      harness.snapshotHandlers.getClassArchiveSnapshot("99999999-9999-4999-8999-999999999999"),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(harness.revalidatedPaths).toEqual([]);
  });
});
