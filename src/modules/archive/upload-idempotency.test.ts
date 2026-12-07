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
const pdfBytes = new TextEncoder().encode("%PDF-1.7 idempotent payload AAAA");
const otherPdfBytes = new TextEncoder().encode("%PDF-1.7 idempotent payload BBBB");

describe("archive upload idempotency and failure recovery", () => {
  it("AC-AR-001.01 AC-AR-002.01 replays completed archiveId for identical retry and rejects conflicting payloads with REQUEST_ID_CONFLICT", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }, { id: classBId }],
      objectStore,
    });

    const service = createArchiveService(repository);
    const requestId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
    const file = new File([pdfBytes], "DHK_Idem.pdf", { type: "application/pdf" });

    const first = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId,
      file,
    });

    if (!first.ok || first.data.status !== "completed") {
      throw new Error("Expected initial upload to complete.");
    }

    objectStore.schedule("put", {
      failWith: { code: "STORAGE_UNAVAILABLE", message: "Should not re-PUT on completed replay." },
    });

    const replay = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId,
      file: new File([pdfBytes], "DHK_Idem.pdf", { type: "application/pdf" }),
    });

    expect(replay).toEqual({
      ok: true,
      data: { status: "completed", archiveId: first.data.archiveId },
    });

    const history = await service.listHistory(actor, classAId);

    expect(history.ok && history.data).toHaveLength(1);

    await expect(
      service.upload(actor, {
        classId: classAId,
        kind: "dhk",
        requestId,
        file: new File([otherPdfBytes], "DHK_Idem.pdf", { type: "application/pdf" }),
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });

    await expect(
      service.upload(actor, {
        classId: classAId,
        kind: "dhun",
        requestId,
        file,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });

    await expect(
      service.upload(actor, {
        classId: classBId,
        kind: "dhk",
        requestId,
        file,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });

    await expect(
      service.upload(otherActor, {
        classId: classAId,
        kind: "dhk",
        requestId,
        file,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });
  });

  it("AC-AR-001.03 keeps pending state on ambiguous upload and verifies storage via head before re-putting on retry", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      objectStore,
    });

    const service = createArchiveService(repository);
    const ambiguousRequestId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";
    const timeoutRequestId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd3";
    const file = new File([pdfBytes], "DHK_Ambiguous.pdf", { type: "application/pdf" });

    objectStore.schedule("put", {
      failWith: { code: "TIMEOUT", applySideEffect: false },
    });

    const pendingWithoutObject = await service.upload(actor, {
      classId: classAId,
      kind: "dhun",
      requestId: timeoutRequestId,
      file,
    });

    expect(pendingWithoutObject).toEqual({
      ok: true,
      data: { status: "pending", requestId: timeoutRequestId },
    });

    const retriedPut = await service.upload(actor, {
      classId: classAId,
      kind: "dhun",
      requestId: timeoutRequestId,
      file,
    });

    expect(retriedPut).toMatchObject({ ok: true, data: { status: "completed" } });

    objectStore.schedule("put", {
      failWith: { code: "AMBIGUOUS", applySideEffect: true },
    });

    const pendingAfterSideEffect = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: ambiguousRequestId,
      file,
    });

    expect(pendingAfterSideEffect).toEqual({
      ok: true,
      data: { status: "pending", requestId: ambiguousRequestId },
    });
    await expect(service.listHistory(actor, classAId)).resolves.toMatchObject({
      ok: true,
      data: [{ kind: "dhun" }],
    });

    objectStore.schedule("put", {
      failWith: { code: "STORAGE_UNAVAILABLE", message: "Should verify via head without re-PUT." },
    });

    const recovered = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: ambiguousRequestId,
      file,
    });

    expect(recovered).toMatchObject({ ok: true, data: { status: "completed" } });

    const history = await service.listHistory(actor, classAId);

    expect(history.ok && history.data).toHaveLength(2);
  });

  it("AC-AR-001.03 AC-AR-004.03 records terminal failure on definitive storage failure, replays same failure, and preserves both empty and prior history", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const priorKey = `archive/${classBId}/prior-op`;
    const priorBytes = new TextEncoder().encode("%PDF-1.7 existing version 1");
    const priorArchiveId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
    const existingDeleteOpId = "ffffffff-ffff-4fff-8fff-fffffffffff1";
    const priorSha = createHash("sha256").update(priorBytes).digest("hex");

    await objectStore.put(
      priorKey,
      new File([priorBytes], "DHK_Prior.pdf", { type: "application/pdf" }),
      priorSha,
    );

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }, { id: classBId }],
      entries: [
        {
          id: priorArchiveId,
          classId: classBId,
          kind: "dhk",
          fileName: "DHK_Prior.pdf",
          fileSize: priorBytes.byteLength,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T08:00:00.000Z",
          objectKey: priorKey,
        },
      ],
      operations: [
        {
          id: existingDeleteOpId,
          kelasId: classBId,
          actorId: actor.id,
          operation: "delete",
          archiveId: priorArchiveId,
          jenisDokumen: "dhk",
          objectKey: priorKey,
          filename: null,
          contentType: null,
          sizeBytes: null,
          contentSha256: null,
          state: "pending",
          lastErrorCode: null,
          nextAttemptAt: null,
        },
      ],
      objectStore,
    });

    const service = createArchiveService(repository);
    const failedEmptyRequestId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd4";
    const failedPriorRequestId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd5";
    const file = new File([pdfBytes], "DHK_Fail.pdf", { type: "application/pdf" });

    objectStore.schedule("put", {
      failWith: { code: "STORAGE_UNAVAILABLE", message: "SeaweedFS unreachable." },
    });

    const firstFailure = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: failedEmptyRequestId,
      file,
    });

    expect(firstFailure).toMatchObject({
      ok: true,
      data: {
        status: "failed",
        code: "STORAGE_UNAVAILABLE",
        message: expect.stringContaining("gagal"),
      },
    });
    await expect(service.listHistory(actor, classAId)).resolves.toEqual({ ok: true, data: [] });

    const replayedFailure = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: failedEmptyRequestId,
      file,
    });

    expect(replayedFailure).toEqual(firstFailure);
    await expect(
      objectStore.head(`archive/${classAId}/${failedEmptyRequestId}`),
    ).resolves.toBeNull();

    objectStore.schedule("put", {
      failWith: { code: "PERMISSION_DENIED", message: "Access denied." },
    });

    const failureWithPrior = await service.upload(actor, {
      classId: classBId,
      kind: "dhk",
      requestId: failedPriorRequestId,
      file,
    });

    expect(failureWithPrior).toMatchObject({
      ok: true,
      data: { status: "failed", code: "STORAGE_UNAVAILABLE" },
    });

    await expect(service.listHistory(actor, classBId)).resolves.toMatchObject({
      ok: true,
      data: [{ id: priorArchiveId, fileName: "DHK_Prior.pdf" }],
    });

    await expect(
      service.upload(actor, {
        classId: classBId,
        kind: "dhk",
        requestId: existingDeleteOpId,
        file,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });
  });
});
