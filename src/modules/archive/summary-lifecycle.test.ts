import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import {
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
  createArchiveService,
  reconcileArchiveOperations,
  type ArchiveKind,
  type ArchiveService,
} from "./index";
import { courseAlpha, programS2, semester2027Ganjil } from "./summary-test-fixtures";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;
const classAId = "40000000-0000-4000-8000-000000000021";
const pdfV1 = new TextEncoder().encode("%PDF-1.7 summary lifecycle v1");
const pdfV2 = new TextEncoder().encode("%PDF-1.7 summary lifecycle v2");
const pngBytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x22]);

async function uploadCompleted(
  service: ArchiveService,
  input: { kind: ArchiveKind; requestId: string; file: File },
): Promise<string> {
  const result = await service.upload(actor, { classId: classAId, ...input });

  if (!result.ok || result.data.status !== "completed") {
    throw new Error("Expected completed archive upload.");
  }

  return result.data.archiveId;
}

async function readSingleSummary(service: ArchiveService) {
  const result = await service.listArchiveSummary(actor, {});

  if (!result.ok || result.data.length !== 1) {
    throw new Error("Expected one class summary row.");
  }

  return result.data[0];
}

function requireTimestamp(value: string | null): number {
  if (!value) {
    throw new Error("Expected lastChangedAt timestamp.");
  }

  return Date.parse(value);
}

describe("archive summary lifecycle transitions", () => {
  it("AC-AR-002.03 AC-AR-003.04 AC-AR-004.04 AC-AR-005.02 AC-AR-005.03 updates status, single-per-kind completeness, and lastChangedAt across multi-version upload and delete-last-entry", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const service = createArchiveService(
      new MemoryArchiveRepository({
        classes: [
          {
            id: classAId,
            name: "S2 - MIKG - 2027",
            semester: semester2027Ganjil,
            program: programS2,
            course: courseAlpha,
          },
        ],
        objectStore,
      }),
    );

    const beforeUpload = await readSingleSummary(service);

    expect(beforeUpload).toMatchObject({
      classId: classAId,
      dhk: "menunggu",
      dhun: "menunggu",
      completedKinds: 0,
      lastChangedAt: null,
    });

    const dhkV1Id = await uploadCompleted(service, {
      kind: "dhk",
      requestId: "60000000-0000-4000-8000-000000000001",
      file: new File([pdfV1], "DHK_v1.pdf", { type: "application/pdf" }),
    });

    const afterDhk1 = await readSingleSummary(service);
    const afterDhk1Ms = requireTimestamp(afterDhk1.lastChangedAt);

    expect(afterDhk1).toMatchObject({ dhk: "sudah_unggah", dhun: "menunggu", completedKinds: 1 });

    const dhkV2Id = await uploadCompleted(service, {
      kind: "dhk",
      requestId: "60000000-0000-4000-8000-000000000002",
      file: new File([pdfV2], "DHK_v2.pdf", { type: "application/pdf" }),
    });

    const afterDhk2 = await readSingleSummary(service);
    const afterDhk2Ms = requireTimestamp(afterDhk2.lastChangedAt);

    expect(afterDhk2Ms).toBeGreaterThan(afterDhk1Ms);
    expect(afterDhk2).toMatchObject({ dhk: "sudah_unggah", dhun: "menunggu", completedKinds: 1 });
    await expect(service.getCompleteness(actor, {})).resolves.toEqual({
      ok: true,
      data: { classCount: 1, dhkUploaded: 1, dhunUploaded: 0, completeClassCount: 0 },
    });

    const dhunId = await uploadCompleted(service, {
      kind: "dhun",
      requestId: "60000000-0000-4000-8000-000000000003",
      file: new File([pngBytes], "DHUN_1.png", { type: "image/png" }),
    });

    await expect(service.getCompleteness(actor, {})).resolves.toEqual({
      ok: true,
      data: { classCount: 1, dhkUploaded: 1, dhunUploaded: 1, completeClassCount: 1 },
    });

    await service.remove(actor, {
      classId: classAId,
      archiveId: dhkV1Id,
      requestId: "60000000-0000-4000-8000-000000000004",
    });

    const afterRemoveDhk1 = await readSingleSummary(service);
    const afterRemoveDhk1Ms = requireTimestamp(afterRemoveDhk1.lastChangedAt);

    expect(afterRemoveDhk1Ms).toBeGreaterThan(afterDhk2Ms);
    expect(afterRemoveDhk1).toMatchObject({
      dhk: "sudah_unggah",
      dhun: "sudah_unggah",
      completedKinds: 2,
    });

    await service.remove(actor, {
      classId: classAId,
      archiveId: dhkV2Id,
      requestId: "60000000-0000-4000-8000-000000000005",
    });

    expect(await readSingleSummary(service)).toMatchObject({
      dhk: "menunggu",
      dhun: "sudah_unggah",
      completedKinds: 1,
    });
    await expect(service.getCompleteness(actor, {})).resolves.toEqual({
      ok: true,
      data: { classCount: 1, dhkUploaded: 0, dhunUploaded: 1, completeClassCount: 0 },
    });

    await service.remove(actor, {
      classId: classAId,
      archiveId: dhunId,
      requestId: "60000000-0000-4000-8000-000000000006",
    });

    const afterRemoveLast = await readSingleSummary(service);

    expect(requireTimestamp(afterRemoveLast.lastChangedAt)).toBeGreaterThan(afterRemoveDhk1Ms);
    expect(afterRemoveLast).toMatchObject({ dhk: "menunggu", dhun: "menunggu", completedKinds: 0 });
    await expect(service.getCompleteness(actor, {})).resolves.toEqual({
      ok: true,
      data: { classCount: 1, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 },
    });
  });

  it("AC-AR-003.04 AC-AR-005.03 keeps summary unchanged during failed or pending operations and updates after reconciliation", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [
        {
          id: classAId,
          name: "S2 - MIKG - 2027",
          semester: semester2027Ganjil,
          program: programS2,
          course: courseAlpha,
        },
      ],
      objectStore,
    });

    const service = createArchiveService(repository);

    objectStore.schedule("put", {
      failWith: { code: "STORAGE_UNAVAILABLE", message: "Storage unreachable." },
    });

    const failedUpload = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: "70000000-0000-4000-8000-000000000001",
      file: new File([pdfV1], "DHK_Fail.pdf", { type: "application/pdf" }),
    });

    expect(failedUpload).toMatchObject({ ok: true, data: { status: "failed" } });
    expect(await readSingleSummary(service)).toMatchObject({
      dhk: "menunggu",
      dhun: "menunggu",
      completedKinds: 0,
      lastChangedAt: null,
    });

    const pendingReqId = "70000000-0000-4000-8000-000000000002";

    objectStore.schedule("put", {
      failWith: { code: "TIMEOUT", message: "Timed out after PUT.", applySideEffect: true },
    });

    const pendingUpload = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: pendingReqId,
      file: new File([pdfV1], "DHK_Ambiguous.pdf", { type: "application/pdf" }),
    });

    expect(pendingUpload).toEqual({
      ok: true,
      data: { status: "pending", requestId: pendingReqId },
    });
    expect(await readSingleSummary(service)).toMatchObject({
      dhk: "menunggu",
      completedKinds: 0,
      lastChangedAt: null,
    });

    await reconcileArchiveOperations(repository, objectStore, {
      now: () => new Date(Date.now() + 60_000),
    });

    const afterUpload = await readSingleSummary(service);
    const afterUploadMs = requireTimestamp(afterUpload.lastChangedAt);

    expect(afterUpload).toMatchObject({ dhk: "sudah_unggah", dhun: "menunggu", completedKinds: 1 });
    await expect(service.getCompleteness(actor, {})).resolves.toEqual({
      ok: true,
      data: { classCount: 1, dhkUploaded: 1, dhunUploaded: 0, completeClassCount: 0 },
    });

    const uploadOp = await service.getOperation(actor, classAId, pendingReqId);

    if (!uploadOp.ok || uploadOp.data.status !== "completed") {
      throw new Error("Expected reconciled upload archiveId.");
    }

    objectStore.schedule("delete", {
      failWith: { code: "AMBIGUOUS", message: "Delete ambiguous.", applySideEffect: true },
    });

    const pendingDeleteReqId = "70000000-0000-4000-8000-000000000003";

    const pendingDelete = await service.remove(actor, {
      classId: classAId,
      archiveId: uploadOp.data.archiveId,
      requestId: pendingDeleteReqId,
    });

    expect(pendingDelete).toEqual({
      ok: true,
      data: { status: "pending", requestId: pendingDeleteReqId },
    });
    expect(await readSingleSummary(service)).toMatchObject({
      dhk: "sudah_unggah",
      completedKinds: 1,
      lastChangedAt: afterUpload.lastChangedAt,
    });

    await reconcileArchiveOperations(repository, objectStore, {
      now: () => new Date(Date.now() + 120_000),
    });

    const afterDelete = await readSingleSummary(service);

    expect(requireTimestamp(afterDelete.lastChangedAt)).toBeGreaterThan(afterUploadMs);
    expect(afterDelete).toMatchObject({ dhk: "menunggu", dhun: "menunggu", completedKinds: 0 });
    await expect(service.getCompleteness(actor, {})).resolves.toEqual({
      ok: true,
      data: { classCount: 1, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 },
    });
  });
});
