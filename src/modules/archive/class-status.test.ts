import { describe, expect, it } from "vitest";
import {
  ArchiveRepositoryError,
  MemoryArchiveRepository,
  createArchiveClassStatusService,
} from "@/modules/archive";
import type { MemoryArchiveEntryRecord } from "@/modules/archive";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;
const classId = "40000000-0000-4000-8000-000000000001";
const otherClassId = "40000000-0000-4000-8000-000000000002";

function archiveEntry(
  index: number,
  kind: "dhk" | "dhun",
  entryClassId: string,
): MemoryArchiveEntryRecord {
  return {
    id: `50000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    classId: entryClassId,
    kind,
    fileName: `${kind}-${index}.pdf`,
    fileSize: 1024,
    fileType: "application/pdf",
    uploadedBy: null,
    createdAt: "2026-11-22T02:00:00Z",
    objectKey: `${entryClassId}/${kind}-${index}.pdf`,
  };
}

const entries = [
  ...Array.from({ length: 25 }, (_, index) => archiveEntry(index + 1, "dhk", classId)),
  archiveEntry(26, "dhun", otherClassId),
];

describe("archive class status", () => {
  it("AC-UI-001.08 returns only the requested class flags regardless of history length", async () => {
    const service = createArchiveClassStatusService(
      new MemoryArchiveRepository({ classes: [{ id: classId }, { id: otherClassId }], entries }),
    );

    await expect(service.getClassStatus(actor, classId)).resolves.toEqual({
      ok: true,
      data: { dhk: "sudah_unggah", dhun: "menunggu" },
    });
  });

  it("AC-UI-001.08 rejects an invalid class ID", async () => {
    const service = createArchiveClassStatusService(new MemoryArchiveRepository());

    await expect(service.getClassStatus(actor, "not-a-uuid")).resolves.toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });
  });

  it("AC-UI-001.08 reports a missing class as not found", async () => {
    const service = createArchiveClassStatusService(new MemoryArchiveRepository());

    await expect(service.getClassStatus(actor, classId)).resolves.toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("AC-UI-001.08 maps a repository failure without masking it as empty", async () => {
    const service = createArchiveClassStatusService({
      async getClassStatus() {
        throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
      },
    });

    await expect(service.getClassStatus(actor, classId)).resolves.toMatchObject({
      ok: false,
      error: { code: "DEPENDENCY_UNAVAILABLE" },
    });
  });
});
