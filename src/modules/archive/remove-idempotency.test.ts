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
const otherActor = { ...actor, id: "99999999-9999-4999-8999-999999999999" };
const classAId = "11111111-1111-4111-8111-111111111111";
const classBId = "22222222-2222-4222-8222-222222222222";
const pdfBytes = new TextEncoder().encode("%PDF-1.7 delete idempotency payload");

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function makeEntry(
  id: string,
  classId: string,
  fileName: string,
  objectKey: string,
  createdAt: string,
) {
  return {
    id,
    classId,
    kind: "dhk" as const,
    fileName,
    fileSize: pdfBytes.byteLength,
    fileType: "application/pdf" as const,
    uploadedBy: actor.id,
    createdAt,
    objectKey,
  };
}

describe("archive remove idempotency", () => {
  it("AC-AR-004.04 replays completed remove for identical requestId and rejects mismatched reuse with REQUEST_ID_CONFLICT", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const archiveA1Id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
    const archiveA2Id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
    const archiveB1Id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
    const uploadOpId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";

    const keyA1 = `archive/${classAId}/op-a1`;
    const keyA2 = `archive/${classAId}/op-a2`;
    const keyB1 = `archive/${classBId}/op-b1`;

    for (const [key, name] of [
      [keyA1, "DHK_A1.pdf"],
      [keyA2, "DHK_A2.pdf"],
      [keyB1, "DHK_B1.pdf"],
    ] as const) {
      await objectStore.put(
        key,
        new File([pdfBytes], name, { type: "application/pdf" }),
        sha256Hex(pdfBytes),
      );
    }

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }, { id: classBId }],
      entries: [
        makeEntry(archiveA1Id, classAId, "DHK_A1.pdf", keyA1, "2026-12-01T08:00:00.000Z"),
        makeEntry(archiveA2Id, classAId, "DHK_A2.pdf", keyA2, "2026-12-02T08:00:00.000Z"),
        makeEntry(archiveB1Id, classBId, "DHK_B1.pdf", keyB1, "2026-12-03T08:00:00.000Z"),
      ],
      operations: [
        {
          id: uploadOpId,
          kelasId: classAId,
          actorId: actor.id,
          operation: "upload",
          archiveId: archiveA2Id,
          jenisDokumen: "dhk",
          objectKey: keyA2,
          filename: "DHK_A2.pdf",
          contentType: "application/pdf",
          sizeBytes: pdfBytes.byteLength,
          contentSha256: sha256Hex(pdfBytes),
          state: "succeeded",
          lastErrorCode: null,
          nextAttemptAt: null,
        },
      ],
      objectStore,
    });

    const service = createArchiveService(repository);
    const requestId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";

    const first = await service.remove(actor, {
      classId: classAId,
      archiveId: archiveA1Id,
      requestId,
    });

    expect(first).toEqual({
      ok: true,
      data: { status: "completed", archiveId: archiveA1Id },
    });

    objectStore.schedule("delete", {
      failWith: { code: "STORAGE_UNAVAILABLE", message: "Should not re-DELETE on replay." },
    });

    const replay = await service.remove(actor, {
      classId: classAId,
      archiveId: archiveA1Id,
      requestId,
    });

    expect(replay).toEqual(first);

    for (const conflictInput of [
      { actor, classId: classAId, archiveId: archiveA2Id, requestId },
      { actor, classId: classBId, archiveId: archiveA1Id, requestId },
      { actor: otherActor, classId: classAId, archiveId: archiveA1Id, requestId },
      { actor, classId: classAId, archiveId: archiveA2Id, requestId: uploadOpId },
    ]) {
      await expect(
        service.remove(conflictInput.actor, {
          classId: conflictInput.classId,
          archiveId: conflictInput.archiveId,
          requestId: conflictInput.requestId,
        }),
      ).resolves.toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });
    }

    await expect(objectStore.head(keyA2)).resolves.not.toBeNull();
    await expect(objectStore.head(keyB1)).resolves.not.toBeNull();
  });
});
