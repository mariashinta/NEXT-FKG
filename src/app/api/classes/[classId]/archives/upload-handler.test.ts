import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
  createArchiveUploadService,
} from "@/modules/archive";
import { createArchiveUploadPostHandler } from "./upload-handler";
import {
  buildValidUploadForm,
  createUploadMultipartRequest,
  uploadHandlerClassAId,
  uploadHandlerPdfBytes,
  uploadHandlerTestActor,
  uploadHandlerTestOrigin,
} from "./upload-handler-test-fixtures";

describe("archive upload route handler", () => {
  beforeEach(() => {
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("APP_ORIGIN", uploadHandlerTestOrigin);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("AC-AR-001.01 AC-AR-002.01 AC-AR-004.03 returns 201 on completed upload, replays same archiveId, and maps 202 pending and 503 failed", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: uploadHandlerClassAId }],
      objectStore,
    });

    const revalidatedPaths: string[] = [];

    const handler = createArchiveUploadPostHandler({
      authorize: async () => ({ ok: true, administrator: uploadHandlerTestActor }),
      service: createArchiveUploadService(repository),
      revalidatePath: (path) => {
        revalidatedPaths.push(path);
      },
    });

    const requestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
    const file = new File([uploadHandlerPdfBytes], "DHK_Handler.pdf", { type: "application/pdf" });

    const first = await handler(
      createUploadMultipartRequest(uploadHandlerClassAId, buildValidUploadForm(requestId, file)),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    expect(first.status).toBe(201);
    expect(first.headers.get("Cache-Control")).toBe("no-store");
    expect(revalidatedPaths).toEqual([
      `/kelas/${uploadHandlerClassAId}`,
      `/kelas/${uploadHandlerClassAId}/arsip`,
      "/arsip/verifikasi",
      "/dashboard",
    ]);
    revalidatedPaths.length = 0;

    const firstJson = await first.json();
    expect(firstJson).toMatchObject({ data: { status: "completed" } });

    const replay = await handler(
      createUploadMultipartRequest(uploadHandlerClassAId, buildValidUploadForm(requestId, file)),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    expect(replay.status).toBe(201);
    expect(replay.headers.get("Cache-Control")).toBe("no-store");
    await expect(replay.json()).resolves.toEqual(firstJson);
    revalidatedPaths.length = 0;

    const pendingRequestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
    objectStore.schedule("put", { failWith: { code: "TIMEOUT", applySideEffect: false } });

    const pending = await handler(
      createUploadMultipartRequest(
        uploadHandlerClassAId,
        buildValidUploadForm(pendingRequestId, file, "dhun"),
      ),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    expect(pending.status).toBe(202);
    expect(pending.headers.get("Cache-Control")).toBe("no-store");
    expect(revalidatedPaths).toEqual([]);
    await expect(pending.json()).resolves.toEqual({
      data: { status: "pending", requestId: pendingRequestId },
    });

    const failedRequestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
    objectStore.schedule("put", { failWith: { code: "STORAGE_UNAVAILABLE" } });

    const failed = await handler(
      createUploadMultipartRequest(
        uploadHandlerClassAId,
        buildValidUploadForm(failedRequestId, file),
      ),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    expect(failed.status).toBe(503);
    expect(failed.headers.get("Cache-Control")).toBe("no-store");
    expect(revalidatedPaths).toEqual([]);
    await expect(failed.json()).resolves.toMatchObject({
      error: { code: "STORAGE_UNAVAILABLE", message: expect.stringContaining("gagal") },
    });
  });
});
