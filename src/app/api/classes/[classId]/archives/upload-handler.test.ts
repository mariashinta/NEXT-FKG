import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_ARCHIVE_BYTES,
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
  createArchiveUploadService,
} from "@/modules/archive";
import type { ArchiveUploadService } from "@/modules/archive";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { createArchiveUploadPostHandler } from "./upload-handler";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;
const localOrigin = "http://127.0.0.1:3100";
const classAId = "11111111-1111-4111-8111-111111111111";
const missingClassId = "33333333-3333-4333-8333-333333333333";
const pdfBytes = new TextEncoder().encode("%PDF-1.7 route handler payload");
const otherPdfBytes = new TextEncoder().encode("%PDF-1.7 different route byte!");

function createMultipartRequest(
  classId: string,
  formData: FormData,
  origin = localOrigin,
): Request {
  return new Request(`${localOrigin}/api/classes/${classId}/archives`, {
    method: "POST",
    headers: { origin },
    body: formData,
  });
}

function buildValidForm(requestId: string, file: File, kind = "dhk"): FormData {
  const formData = new FormData();
  formData.append("kind", kind);
  formData.append("requestId", requestId);
  formData.append("file", file);

  return formData;
}

describe("archive upload route handler", () => {
  beforeEach(() => {
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("APP_ORIGIN", localOrigin);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("AC-AR-001.01 AC-AR-002.01 AC-AR-004.03 returns 201 on completed upload, replays same archiveId, and maps 202 pending and 503 failed", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      objectStore,
    });

    const handler = createArchiveUploadPostHandler({
      authorize: async () => ({ ok: true, administrator: actor }),
      service: createArchiveUploadService(repository),
    });

    const requestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
    const file = new File([pdfBytes], "DHK_Handler.pdf", { type: "application/pdf" });

    const first = await handler(createMultipartRequest(classAId, buildValidForm(requestId, file)), {
      params: Promise.resolve({ classId: classAId }),
    });

    expect(first.status).toBe(201);
    expect(first.headers.get("Cache-Control")).toBe("no-store");
    const firstJson = await first.json();
    expect(firstJson).toMatchObject({ data: { status: "completed" } });

    const replay = await handler(
      createMultipartRequest(classAId, buildValidForm(requestId, file)),
      {
        params: Promise.resolve({ classId: classAId }),
      },
    );

    expect(replay.status).toBe(201);
    expect(replay.headers.get("Cache-Control")).toBe("no-store");
    await expect(replay.json()).resolves.toEqual(firstJson);

    const pendingRequestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
    objectStore.schedule("put", { failWith: { code: "TIMEOUT", applySideEffect: false } });

    const pending = await handler(
      createMultipartRequest(classAId, buildValidForm(pendingRequestId, file, "dhun")),
      { params: Promise.resolve({ classId: classAId }) },
    );

    expect(pending.status).toBe(202);
    expect(pending.headers.get("Cache-Control")).toBe("no-store");
    await expect(pending.json()).resolves.toEqual({
      data: { status: "pending", requestId: pendingRequestId },
    });

    const failedRequestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
    objectStore.schedule("put", { failWith: { code: "STORAGE_UNAVAILABLE" } });

    const failed = await handler(
      createMultipartRequest(classAId, buildValidForm(failedRequestId, file)),
      { params: Promise.resolve({ classId: classAId }) },
    );

    expect(failed.status).toBe(503);
    expect(failed.headers.get("Cache-Control")).toBe("no-store");
    await expect(failed.json()).resolves.toMatchObject({
      error: { code: "STORAGE_UNAVAILABLE", message: expect.stringContaining("gagal") },
    });
  });

  it("AC-AR-001.02 AC-AR-002.02 enforces cross-origin 403, auth 401, multipart limits 413, type 415, 404, and 409 conflict", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      objectStore,
    });

    const service = createArchiveUploadService(repository);

    const handler = createArchiveUploadPostHandler({
      authorize: async () => ({ ok: true, administrator: actor }),
      service,
    });

    const crossOrigin = await handler(
      createMultipartRequest(
        classAId,
        buildValidForm("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1", new File([pdfBytes], "a.pdf")),
        "https://attacker.example",
      ),
      { params: Promise.resolve({ classId: classAId }) },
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
      createMultipartRequest(
        classAId,
        buildValidForm("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1", new File([pdfBytes], "a.pdf")),
      ),
      { params: Promise.resolve({ classId: classAId }) },
    );

    expect(unauthenticated.status).toBe(401);

    const badClass = await handler(
      createMultipartRequest(
        "not-a-uuid",
        buildValidForm("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1", new File([pdfBytes], "a.pdf")),
      ),
      { params: Promise.resolve({ classId: "not-a-uuid" }) },
    );

    expect(badClass.status).toBe(400);
    expect(badClass.headers.get("Cache-Control")).toBe("no-store");

    const unexpectedFieldsForm = buildValidForm(
      "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
      new File([pdfBytes], "DHK.pdf", { type: "application/pdf" }),
    );

    unexpectedFieldsForm.append("extra", "smuggled");

    const unexpected = await handler(createMultipartRequest(classAId, unexpectedFieldsForm), {
      params: Promise.resolve({ classId: classAId }),
    });

    expect(unexpected.status).toBe(400);
    expect(unexpected.headers.get("Cache-Control")).toBe("no-store");

    const streamExceededRequest = new Request(`${localOrigin}/api/classes/${classAId}/archives`, {
      method: "POST",
      headers: {
        origin: localOrigin,
        "content-type": "multipart/form-data; boundary=unused",
      },
      body: new Uint8Array(MAX_ARCHIVE_BYTES + 65_537),
    });

    const streamExceeded = await handler(streamExceededRequest, {
      params: Promise.resolve({ classId: classAId }),
    });

    expect(streamExceeded.status).toBe(413);
    expect(streamExceeded.headers.get("Cache-Control")).toBe("no-store");
    await expect(streamExceeded.json()).resolves.toMatchObject({
      error: { code: "FILE_TOO_LARGE", message: expect.stringContaining("5 MB") },
    });

    const unsupported = await handler(
      createMultipartRequest(
        classAId,
        buildValidForm(
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2",
          new File(["plain text"], "bad.txt", { type: "text/plain" }),
        ),
      ),
      { params: Promise.resolve({ classId: classAId }) },
    );

    expect(unsupported.status).toBe(415);
    expect(unsupported.headers.get("Cache-Control")).toBe("no-store");

    const notFound = await handler(
      createMultipartRequest(
        missingClassId,
        buildValidForm(
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3",
          new File([pdfBytes], "DHK.pdf", { type: "application/pdf" }),
        ),
      ),
      { params: Promise.resolve({ classId: missingClassId }) },
    );

    expect(notFound.status).toBe(404);
    expect(notFound.headers.get("Cache-Control")).toBe("no-store");

    const conflictRequestId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4";

    await handler(
      createMultipartRequest(
        classAId,
        buildValidForm(
          conflictRequestId,
          new File([pdfBytes], "DHK.pdf", { type: "application/pdf" }),
        ),
      ),
      { params: Promise.resolve({ classId: classAId }) },
    );

    const conflict = await handler(
      createMultipartRequest(
        classAId,
        buildValidForm(
          conflictRequestId,
          new File([otherPdfBytes], "DHK.pdf", { type: "application/pdf" }),
        ),
      ),
      { params: Promise.resolve({ classId: classAId }) },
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
      authorize: async () => ({ ok: true, administrator: actor }),
      service: dependencyDownService,
    })(
      createMultipartRequest(
        classAId,
        buildValidForm(
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5",
          new File([pdfBytes], "DHK.pdf", { type: "application/pdf" }),
        ),
      ),
      { params: Promise.resolve({ classId: classAId }) },
    );

    expect(dependencyDown.status).toBe(503);
    expect(dependencyDown.headers.get("Cache-Control")).toBe("no-store");
  });
});
