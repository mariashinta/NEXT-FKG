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
const pdfBytes = new TextEncoder().encode("%PDF-1.7 concurrent payload AAAA");
const otherBytes = new TextEncoder().encode("%PDF-1.7 concurrent payload BBBB");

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

describe("archive upload concurrency", () => {
  it("AC-AR-001.01 serializes concurrent uploads with the same requestId and emits a single entry", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      objectStore,
    });

    const service = createArchiveService(repository);
    const requestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9";
    const file = new File([pdfBytes], "DHK_Concurrent.pdf", { type: "application/pdf" });

    const gate = createDeferred();
    objectStore.schedule("put", { gate: gate.promise });
    objectStore.schedule("put", {
      failWith: { code: "STORAGE_UNAVAILABLE", message: "Should not run a second PUT." },
    });

    const firstPromise = service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId,
      file,
    });

    const secondPromise = service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId,
      file,
    });

    await new Promise((resolve) => setTimeout(resolve, 20));
    gate.resolve();

    const [first, second] = await Promise.all([firstPromise, secondPromise]);

    expect(first).toMatchObject({ ok: true, data: { status: "completed" } });
    expect(second).toEqual(first);

    const history = await service.listHistory(actor, classAId);

    expect(history.ok && history.data).toHaveLength(1);
  });

  it("AC-AR-001.01 rejects a concurrent upload with the same requestId and different payload as REQUEST_ID_CONFLICT", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      objectStore,
    });

    const service = createArchiveService(repository);
    const conflictRequestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10";
    const file = new File([pdfBytes], "DHK_Concurrent.pdf", { type: "application/pdf" });

    const conflictGate = createDeferred();
    objectStore.schedule("put", { gate: conflictGate.promise });

    const leaderPromise = service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: conflictRequestId,
      file,
    });

    await new Promise((resolve) => setTimeout(resolve, 20));

    const contenderPromise = service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: conflictRequestId,
      file: new File([otherBytes], "DHK_Concurrent.pdf", { type: "application/pdf" }),
    });

    await new Promise((resolve) => setTimeout(resolve, 20));
    conflictGate.resolve();

    const [leader, contender] = await Promise.all([leaderPromise, contenderPromise]);

    expect(leader).toMatchObject({ ok: true, data: { status: "completed" } });
    expect(contender).toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });
  });
});
