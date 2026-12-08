import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_ARCHIVE_BYTES,
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
  createArchiveUploadService,
} from "@/modules/archive";
import type { ArchiveUploadService } from "@/modules/archive";
import { createArchiveUploadPostHandler } from "./upload-handler";
import {
  buildValidUploadForm,
  createUploadMultipartRequest,
  uploadHandlerClassAId,
  uploadHandlerMissingClassId,
  uploadHandlerOtherPdfBytes,
  uploadHandlerPdfBytes,
  uploadHandlerTestActor,
  uploadHandlerTestOrigin,
} from "./upload-handler-test-fixtures";

describe("archive upload route handler errors", () => {
  beforeEach(() => {
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("APP_ORIGIN", uploadHandlerTestOrigin);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("AC-AR-001.02 AC-AR-002.02 enforces cross-origin 403, auth 401, multipart limits 413, type 415, 404, and 409 conflict", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: uploadHandlerClassAId }],
      objectStore,
    });

    const service = createArchiveUploadService(repository);

    const handler = createArchiveUploadPostHandler({
      authorize: async () => ({ ok: true, administrator: uploadHandlerTestActor }),
      service,
    });

    const crossOrigin = await handler(
      createUploadMultipartRequest(
        uploadHandlerClassAId,
        buildValidUploadForm(
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
          new File([uploadHandlerPdfBytes], "a.pdf"),
        ),
        "https://attacker.example",
      ),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    expect(crossOrigin.status).toBe(403);
    expect(crossOrigin.headers.get("Cache-Control")).toBe("no-store");

    const unauthenticatedHandler = createArchiveUploadPostHandler({
      authorize: async () => ({
        ok: false,
        response: Response.json(
          { error: { code: "UNAUTHENTICATED", message: "Sesi tidak berlaku." } },
          { status: 401, headers: { "Cache-Control": "no-store" } },
        ),
      }),
      service,
    });

    const unauthenticated = await unauthenticatedHandler(
      createUploadMultipartRequest(
        uploadHandlerClassAId,
        buildValidUploadForm(
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
          new File([uploadHandlerPdfBytes], "a.pdf"),
        ),
      ),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    expect(unauthenticated.status).toBe(401);

    const badClass = await handler(
      createUploadMultipartRequest(
        "not-a-uuid",
        buildValidUploadForm(
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
          new File([uploadHandlerPdfBytes], "a.pdf"),
        ),
      ),
      { params: Promise.resolve({ classId: "not-a-uuid" }) },
    );

    expect(badClass.status).toBe(400);
    expect(badClass.headers.get("Cache-Control")).toBe("no-store");

    const unexpectedFieldsForm = buildValidUploadForm(
      "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
      new File([uploadHandlerPdfBytes], "DHK.pdf", { type: "application/pdf" }),
    );

    unexpectedFieldsForm.append("extra", "smuggled");

    const unexpected = await handler(
      createUploadMultipartRequest(uploadHandlerClassAId, unexpectedFieldsForm),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    expect(unexpected.status).toBe(400);
    expect(unexpected.headers.get("Cache-Control")).toBe("no-store");

    const streamExceededRequest = new Request(
      `${uploadHandlerTestOrigin}/api/classes/${uploadHandlerClassAId}/archives`,
      {
        method: "POST",
        headers: {
          origin: uploadHandlerTestOrigin,
          "content-type": "multipart/form-data; boundary=unused",
        },
        body: new Uint8Array(MAX_ARCHIVE_BYTES + 65_537),
      },
    );

    const streamExceeded = await handler(streamExceededRequest, {
      params: Promise.resolve({ classId: uploadHandlerClassAId }),
    });

    expect(streamExceeded.status).toBe(413);
    expect(streamExceeded.headers.get("Cache-Control")).toBe("no-store");
    await expect(streamExceeded.json()).resolves.toMatchObject({
      error: { code: "FILE_TOO_LARGE", message: expect.stringContaining("5 MB") },
    });

    const unsupported = await handler(
      createUploadMultipartRequest(
        uploadHandlerClassAId,
        buildValidUploadForm(
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2",
          new File(["plain text"], "bad.txt", { type: "text/plain" }),
        ),
      ),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    expect(unsupported.status).toBe(415);
    expect(unsupported.headers.get("Cache-Control")).toBe("no-store");

    const notFound = await handler(
      createUploadMultipartRequest(
        uploadHandlerMissingClassId,
        buildValidUploadForm(
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3",
          new File([uploadHandlerPdfBytes], "DHK.pdf", { type: "application/pdf" }),
        ),
      ),
      { params: Promise.resolve({ classId: uploadHandlerMissingClassId }) },
    );

    expect(notFound.status).toBe(404);
    expect(notFound.headers.get("Cache-Control")).toBe("no-store");

    const conflictRequestId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4";

    await handler(
      createUploadMultipartRequest(
        uploadHandlerClassAId,
        buildValidUploadForm(
          conflictRequestId,
          new File([uploadHandlerPdfBytes], "DHK.pdf", { type: "application/pdf" }),
        ),
      ),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    const conflict = await handler(
      createUploadMultipartRequest(
        uploadHandlerClassAId,
        buildValidUploadForm(
          conflictRequestId,
          new File([uploadHandlerOtherPdfBytes], "DHK.pdf", { type: "application/pdf" }),
        ),
      ),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    expect(conflict.status).toBe(409);
    expect(conflict.headers.get("Cache-Control")).toBe("no-store");
    await expect(conflict.json()).resolves.toMatchObject({
      error: { code: "REQUEST_ID_CONFLICT" },
    });

    const dependencyDownService: ArchiveUploadService = {
      upload: async () => ({
        ok: false,
        error: { code: "DEPENDENCY_UNAVAILABLE", message: "DB unavailable." },
      }),
    };

    const dependencyDown = await createArchiveUploadPostHandler({
      authorize: async () => ({ ok: true, administrator: uploadHandlerTestActor }),
      service: dependencyDownService,
    })(
      createUploadMultipartRequest(
        uploadHandlerClassAId,
        buildValidUploadForm(
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5",
          new File([uploadHandlerPdfBytes], "DHK.pdf", { type: "application/pdf" }),
        ),
      ),
      { params: Promise.resolve({ classId: uploadHandlerClassAId }) },
    );

    expect(dependencyDown.status).toBe(503);
    expect(dependencyDown.headers.get("Cache-Control")).toBe("no-store");
  });
});
