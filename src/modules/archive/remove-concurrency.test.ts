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
const pdfBytes = new TextEncoder().encode("%PDF-1.7 delete concurrency payload");

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function createDeferred() {
  let resolvePromise: (() => void) | undefined;

  const promise = new Promise<void>((resolve) => {
    resolvePromise = resolve;
  });

  return {
    promise,
    resolve: () => {
      resolvePromise?.();
    },
  };
}

describe("archive remove concurrency", () => {
  it("AC-AR-004.04 serializes concurrent same-ID deletes and rejects a different requestId with CONFLICT when a delete is active", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const archiveA1Id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
    const keyA1 = `archive/${classAId}/op-concurrent`;

    await objectStore.put(
      keyA1,
      new File([pdfBytes], "DHK_Concurrent.pdf", { type: "application/pdf" }),
      sha256Hex(pdfBytes),
    );

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      entries: [
        {
          id: archiveA1Id,
          classId: classAId,
          kind: "dhk",
          fileName: "DHK_Concurrent.pdf",
          fileSize: pdfBytes.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T08:00:00.000Z",
          objectKey: keyA1,
        },
      ],
      objectStore,
    });

    const service = createArchiveService(repository);
    const leaderReqId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";
    const contenderReqId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd3";

    const gate = createDeferred();
    objectStore.schedule("delete", { gate: gate.promise });
    objectStore.schedule("delete", {
      failWith: { code: "STORAGE_UNAVAILABLE", message: "Second DELETE must not run." },
    });

    const leaderPromise = service.remove(actor, {
      classId: classAId,
      archiveId: archiveA1Id,
      requestId: leaderReqId,
    });

    await new Promise((resolve) => setTimeout(resolve, 20));

    const sameIdFollowerPromise = service.remove(actor, {
      classId: classAId,
      archiveId: archiveA1Id,
      requestId: leaderReqId,
    });

    const conflictResult = await service.remove(actor, {
      classId: classAId,
      archiveId: archiveA1Id,
      requestId: contenderReqId,
    });

    expect(conflictResult).toMatchObject({ ok: false, error: { code: "CONFLICT" } });

    gate.resolve();

    const [leaderResult, followerResult] = await Promise.all([
      leaderPromise,
      sameIdFollowerPromise,
    ]);

    expect(leaderResult).toEqual({
      ok: true,
      data: { status: "completed", archiveId: archiveA1Id },
    });
    expect(followerResult).toEqual(leaderResult);
  });
});
