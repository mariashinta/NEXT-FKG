import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { MemoryArchiveObjectStore, MemoryArchiveRepository, createArchiveService } from "./index";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;
const classAId = "11111111-1111-4111-8111-111111111111";
const pdfBytes = new TextEncoder().encode("%PDF-1.7 delete failure recovery payload");

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function makeEntry(
  id: string,
  kind: "dhk" | "dhun",
  fileName: string,
  objectKey: string,
  createdAt: string,
) {
  return {
    id,
    classId: classAId,
    kind,
    fileName,
    fileSize: pdfBytes.byteLength,
    fileType: "application/pdf" as const,
    uploadedBy: actor.id,
    createdAt,
    objectKey,
  };
}

describe("archive remove failure and pending recovery", () => {
  it("AC-AR-004.01 AC-AR-004.04 keeps entry and blocks preview/competing delete on ambiguous failure, then recovers via head() on retry", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const archiveTimeoutId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
    const archiveAmbiguousId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
    const keyTimeout = `archive/${classAId}/op-timeout`;
    const keyAmbiguous = `archive/${classAId}/op-ambiguous`;

    for (const [key, name] of [
      [keyTimeout, "DHK_Timeout.pdf"],
      [keyAmbiguous, "DHUN_Ambiguous.pdf"],
    ] as const) {
      await objectStore.put(
        key,
        new File([pdfBytes], name, { type: "application/pdf" }),
        sha256Hex(pdfBytes),
      );
    }

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      entries: [
        makeEntry(
          archiveTimeoutId,
          "dhk",
          "DHK_Timeout.pdf",
          keyTimeout,
          "2026-12-01T08:00:00.000Z",
        ),
        makeEntry(
          archiveAmbiguousId,
          "dhun",
          "DHUN_Ambiguous.pdf",
          keyAmbiguous,
          "2026-12-02T08:00:00.000Z",
        ),
      ],
      objectStore,
    });

    const service = createArchiveService(repository);
    const timeoutReqId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd4";
    const ambiguousReqId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd5";

    objectStore.schedule("delete", {
      failWith: { code: "TIMEOUT", applySideEffect: false },
    });

    await expect(
      service.remove(actor, {
        classId: classAId,
        archiveId: archiveTimeoutId,
        requestId: timeoutReqId,
      }),
    ).resolves.toEqual({ ok: true, data: { status: "pending", requestId: timeoutReqId } });

    await expect(service.openPreview(actor, classAId, archiveTimeoutId)).resolves.toMatchObject({
      ok: false,
      error: { code: "ARCHIVE_DELETE_PENDING" },
    });
    await expect(
      service.remove(actor, {
        classId: classAId,
        archiveId: archiveTimeoutId,
        requestId: "dddddddd-dddd-4ddd-8ddd-ddddddddddd6",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "CONFLICT" } });

    objectStore.schedule("head", { failWith: { code: "TIMEOUT" } });
    await expect(
      service.remove(actor, {
        classId: classAId,
        archiveId: archiveTimeoutId,
        requestId: timeoutReqId,
      }),
    ).resolves.toEqual({ ok: true, data: { status: "pending", requestId: timeoutReqId } });

    await expect(
      service.remove(actor, {
        classId: classAId,
        archiveId: archiveTimeoutId,
        requestId: timeoutReqId,
      }),
    ).resolves.toEqual({ ok: true, data: { status: "completed", archiveId: archiveTimeoutId } });
    await expect(objectStore.head(keyTimeout)).resolves.toBeNull();

    objectStore.schedule("delete", {
      failWith: { code: "AMBIGUOUS", applySideEffect: true },
    });

    await expect(
      service.remove(actor, {
        classId: classAId,
        archiveId: archiveAmbiguousId,
        requestId: ambiguousReqId,
      }),
    ).resolves.toEqual({ ok: true, data: { status: "pending", requestId: ambiguousReqId } });

    objectStore.schedule("delete", {
      failWith: { code: "STORAGE_UNAVAILABLE", message: "Should confirm via head without DELETE." },
    });

    await expect(
      service.remove(actor, {
        classId: classAId,
        archiveId: archiveAmbiguousId,
        requestId: ambiguousReqId,
      }),
    ).resolves.toEqual({ ok: true, data: { status: "completed", archiveId: archiveAmbiguousId } });
    await expect(service.listHistory(actor, classAId)).resolves.toEqual({ ok: true, data: [] });
  });

  it("AC-AR-004.01 AC-AR-004.04 records terminal failed on definitive storage error, preserves entry, restores preview, replays failure, and allows retry with a new requestId", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const archiveId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
    const key = `archive/${classAId}/op-definitive-fail`;

    await objectStore.put(
      key,
      new File([pdfBytes], "DHK_Definitive_Fail.pdf", { type: "application/pdf" }),
      sha256Hex(pdfBytes),
    );

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      entries: [
        makeEntry(archiveId, "dhk", "DHK_Definitive_Fail.pdf", key, "2026-12-01T08:00:00.000Z"),
      ],
      objectStore,
    });

    const service = createArchiveService(repository);
    const failedReqId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd7";
    const retryNewReqId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd8";

    objectStore.schedule("delete", {
      failWith: { code: "PERMISSION_DENIED", message: "Bucket write denied." },
    });

    const firstFailure = await service.remove(actor, {
      classId: classAId,
      archiveId,
      requestId: failedReqId,
    });

    expect(firstFailure).toMatchObject({
      ok: true,
      data: {
        status: "failed",
        code: "STORAGE_UNAVAILABLE",
        message: expect.stringContaining("gagal"),
      },
    });
    await expect(service.listHistory(actor, classAId)).resolves.toMatchObject({
      ok: true,
      data: [{ id: archiveId, fileName: "DHK_Definitive_Fail.pdf" }],
    });

    const previewAfterFailure = await service.openPreview(actor, classAId, archiveId);
    expect(previewAfterFailure.ok).toBe(true);

    if (previewAfterFailure.ok) {
      await previewAfterFailure.data.stream.cancel();
    }

    await expect(
      service.remove(actor, { classId: classAId, archiveId, requestId: failedReqId }),
    ).resolves.toEqual(firstFailure);
    await expect(objectStore.head(key)).resolves.not.toBeNull();

    await expect(
      service.remove(actor, { classId: classAId, archiveId, requestId: retryNewReqId }),
    ).resolves.toEqual({ ok: true, data: { status: "completed", archiveId } });
    await expect(objectStore.head(key)).resolves.toBeNull();

    objectStore.schedule("delete", {
      failWith: { code: "TIMEOUT", message: "Should not re-DELETE on terminal failed replay." },
    });
    await expect(
      service.remove(actor, { classId: classAId, archiveId, requestId: failedReqId }),
    ).resolves.toEqual(firstFailure);
  });
});
