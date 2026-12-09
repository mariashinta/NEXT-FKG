import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
  createArchiveHistoryService,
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

describe("archive upload boundary controls", () => {
  beforeEach(() => {
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("APP_ORIGIN", uploadHandlerTestOrigin);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("AC-UMUM.01 rejects missing-origin 403, non-admin 403, and cross-class requestId reuse 409", async () => {
    const classBId = "22222222-2222-4222-8222-222222222222";
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: uploadHandlerClassAId }, { id: classBId }],
      objectStore,
    });

    const service = createArchiveUploadService(repository);
    let authorizeCalls = 0;

    const handler = createArchiveUploadPostHandler({
      authorize: async () => {
        authorizeCalls += 1;

        return { ok: true, administrator: uploadHandlerTestActor };
      },
      service,
    });

    const missingOriginResponse = await handler(
      new Request(`${uploadHandlerTestOrigin}/api/classes/${uploadHandlerClassAId}/archives`, {
        method: "POST",
        body: buildValidUploadForm(
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6",
          new File([uploadHandlerPdfBytes], "DHK.pdf", { type: "application/pdf" }),
        ),
      }),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    expect(missingOriginResponse.status).toBe(403);
    expect(missingOriginResponse.headers.get("Cache-Control")).toBe("no-store");
    expect(authorizeCalls).toBe(0);

    const nonAdminHandler = createArchiveUploadPostHandler({
      authorize: async () => ({
        ok: false,
        response: Response.json(
          { error: { code: "FORBIDDEN", message: "Akses Administrator diperlukan." } },
          { status: 403, headers: { "Cache-Control": "no-store" } },
        ),
      }),
      service,
    });

    const forbiddenResponse = await nonAdminHandler(
      createUploadMultipartRequest(
        uploadHandlerClassAId,
        buildValidUploadForm(
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb7",
          new File([uploadHandlerPdfBytes], "DHK.pdf", { type: "application/pdf" }),
        ),
      ),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    expect(forbiddenResponse.status).toBe(403);
    expect(forbiddenResponse.headers.get("Cache-Control")).toBe("no-store");

    const sharedRequestId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb8";

    const firstUpload = await handler(
      createUploadMultipartRequest(
        uploadHandlerClassAId,
        buildValidUploadForm(
          sharedRequestId,
          new File([uploadHandlerPdfBytes], "DHK.pdf", { type: "application/pdf" }),
        ),
      ),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    expect(firstUpload.status).toBe(201);

    const crossClassReuse = await handler(
      createUploadMultipartRequest(
        classBId,
        buildValidUploadForm(
          sharedRequestId,
          new File([uploadHandlerPdfBytes], "DHK.pdf", { type: "application/pdf" }),
        ),
      ),
      { params: Promise.resolve({ classId: classBId }) },
    );

    expect(crossClassReuse.status).toBe(409);
    expect(crossClassReuse.headers.get("Cache-Control")).toBe("no-store");
    await expect(crossClassReuse.json()).resolves.toMatchObject({
      error: { code: "REQUEST_ID_CONFLICT" },
    });

    const classBHistory = await createArchiveHistoryService(repository).listHistory(
      uploadHandlerTestActor,
      classBId,
    );

    expect(classBHistory).toEqual({ ok: true, data: [] });
  });
});
