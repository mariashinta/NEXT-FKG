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
const missingClassId = "33333333-3333-4333-8333-333333333333";
const pdfBytes = new TextEncoder().encode("%PDF-1.7 last-changed");

describe("archive class lastChangedAt reader", () => {
  it("AC-AR-003.04 AC-AR-004.04 returns null before changes and preserves deletion timestamp after last entry is deleted", async () => {
    const objectStore = new MemoryArchiveObjectStore();

    const repository = new MemoryArchiveRepository({
      classes: [{ id: classAId }],
      objectStore,
    });

    const service = createArchiveService(repository);

    await expect(service.getLastChangedAt(actor, classAId)).resolves.toEqual({
      ok: true,
      data: null,
    });

    const upload = await service.upload(actor, {
      classId: classAId,
      kind: "dhk",
      requestId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
      file: new File([pdfBytes], "DHK_Single.pdf", { type: "application/pdf" }),
    });

    expect(upload.ok).toBe(true);

    if (!upload.ok || upload.data.status !== "completed") {
      throw new Error("Expected completed upload.");
    }

    const afterUpload = await service.getLastChangedAt(actor, classAId);

    expect(afterUpload.ok).toBe(true);

    if (!afterUpload.ok || !afterUpload.data) {
      throw new Error("Expected non-null lastChangedAt after upload.");
    }

    const uploadedMs = Date.parse(afterUpload.data);

    const remove = await service.remove(actor, {
      classId: classAId,
      archiveId: upload.data.archiveId,
      requestId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
    });

    expect(remove).toEqual({
      ok: true,
      data: { status: "completed", archiveId: upload.data.archiveId },
    });

    await expect(service.listHistory(actor, classAId)).resolves.toEqual({ ok: true, data: [] });

    const afterDelete = await service.getLastChangedAt(actor, classAId);

    expect(afterDelete.ok).toBe(true);

    if (!afterDelete.ok || !afterDelete.data) {
      throw new Error("Expected preserved deletion timestamp after deleting last entry.");
    }

    expect(Date.parse(afterDelete.data)).toBeGreaterThan(uploadedMs);

    await expect(service.getLastChangedAt(actor, "not-a-uuid")).resolves.toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });
    await expect(service.getLastChangedAt(actor, missingClassId)).resolves.toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });
});
