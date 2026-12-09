import { describe, expect, it, vi } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { MemoryArchiveObjectStore, MemoryArchiveRepository, createArchiveService } from "./index";
import {
  courseAlpha,
  courseBeta,
  programPpdgs,
  programS2,
  semester2026Genap,
  semester2027Ganjil,
  semester2027Genap,
} from "./summary-test-fixtures";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;

describe("archive summary and completeness service", () => {
  it("AC-AR-005.01 AC-AR-005.05 returns empty summary and zero completeness for empty scope and rejects invalid filters", async () => {
    const service = createArchiveService(new MemoryArchiveRepository());

    await expect(service.listArchiveSummary(actor, {})).resolves.toEqual({ ok: true, data: [] });
    await expect(service.getCompleteness(actor, {})).resolves.toEqual({
      ok: true,
      data: {
        classCount: 0,
        dhkUploaded: 0,
        dhunUploaded: 0,
        completeClassCount: 0,
      },
    });
    await expect(service.getWorkspaceSummary(actor, {})).resolves.toEqual({
      ok: true,
      data: {
        rows: [],
        completeness: {
          classCount: 0,
          dhkUploaded: 0,
          dhunUploaded: 0,
          completeClassCount: 0,
        },
      },
    });

    await expect(
      service.listArchiveSummary(actor, { semesterId: "not-a-uuid" }),
    ).resolves.toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: [expect.objectContaining({ field: "semesterId" })],
      },
    });
    await expect(
      service.getWorkspaceSummary(actor, { semesterId: "not-a-uuid" }),
    ).resolves.toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: [expect.objectContaining({ field: "semesterId" })],
      },
    });

    await expect(
      service.getCompleteness(actor, { programId: "bad-program-id" }),
    ).resolves.toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: [expect.objectContaining({ field: "programId" })],
      },
    });
  });

  it("AC-AR-002.03 AC-AR-003.01 AC-AR-003.02 AC-AR-003.03 AC-AR-005.02 summarizes class identity, independent DHK/DHUN statuses, completeness, and required ordering", async () => {
    const classOlderId = "40000000-0000-4000-8000-000000000001";
    const classGenapId = "40000000-0000-4000-8000-000000000002";
    const classTieHighId = "40000000-0000-4000-8000-000000000004";
    const classTieLowId = "40000000-0000-4000-8000-000000000003";

    const repository = new MemoryArchiveRepository({
      classes: [
        {
          id: classOlderId,
          name: "PPDGS - KONS - 2026",
          semester: semester2026Genap,
          program: programPpdgs,
          course: courseBeta,
        },
        {
          id: classGenapId,
          name: "S2 - MIKG - 2027",
          semester: semester2027Genap,
          program: programS2,
          course: courseAlpha,
        },
        {
          id: classTieHighId,
          name: "S2 - MIKG - 2027",
          semester: semester2027Ganjil,
          program: programS2,
          course: courseAlpha,
        },
        {
          id: classTieLowId,
          name: "S2 - MIKG - 2027",
          semester: semester2027Ganjil,
          program: programS2,
          course: courseBeta,
        },
      ],
      entries: [
        {
          id: "50000000-0000-4000-8000-000000000001",
          classId: classTieLowId,
          kind: "dhk",
          fileName: "DHK_1.pdf",
          fileSize: 1024,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T08:00:00.000Z",
          objectKey: `archive/${classTieLowId}/op-1`,
        },
        {
          id: "50000000-0000-4000-8000-000000000002",
          classId: classTieLowId,
          kind: "dhun",
          fileName: "DHUN_1.pdf",
          fileSize: 2048,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-02T09:00:00.000Z",
          objectKey: `archive/${classTieLowId}/op-2`,
        },
        {
          id: "50000000-0000-4000-8000-000000000003",
          classId: classTieHighId,
          kind: "dhk",
          fileName: "DHK_2.pdf",
          fileSize: 1500,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-01T11:00:00.000Z",
          objectKey: `archive/${classTieHighId}/op-3`,
        },
        {
          id: "50000000-0000-4000-8000-000000000004",
          classId: classGenapId,
          kind: "dhun",
          fileName: "DHUN_Genap.png",
          fileSize: 3000,
          fileType: "image/png",
          uploadedBy: actor.id,
          createdAt: "2026-12-03T10:00:00.000Z",
          objectKey: `archive/${classGenapId}/op-4`,
        },
      ],
    });

    const service = createArchiveService(repository);
    const summary = await service.listArchiveSummary(actor, {});
    const completeness = await service.getCompleteness(actor, {});
    const workspace = await service.getWorkspaceSummary(actor, {});

    expect(summary).toEqual({
      ok: true,
      data: [
        {
          classId: classTieLowId,
          className: "S2 - MIKG - 2027",
          semester: semester2027Ganjil,
          program: programS2,
          course: courseBeta,
          dhk: "sudah_unggah",
          dhun: "sudah_unggah",
          completedKinds: 2,
          lastChangedAt: "2026-12-02T09:00:00.000Z",
        },
        {
          classId: classTieHighId,
          className: "S2 - MIKG - 2027",
          semester: semester2027Ganjil,
          program: programS2,
          course: courseAlpha,
          dhk: "sudah_unggah",
          dhun: "menunggu",
          completedKinds: 1,
          lastChangedAt: "2026-12-01T11:00:00.000Z",
        },
        {
          classId: classGenapId,
          className: "S2 - MIKG - 2027",
          semester: semester2027Genap,
          program: programS2,
          course: courseAlpha,
          dhk: "menunggu",
          dhun: "sudah_unggah",
          completedKinds: 1,
          lastChangedAt: "2026-12-03T10:00:00.000Z",
        },
        {
          classId: classOlderId,
          className: "PPDGS - KONS - 2026",
          semester: semester2026Genap,
          program: programPpdgs,
          course: courseBeta,
          dhk: "menunggu",
          dhun: "menunggu",
          completedKinds: 0,
          lastChangedAt: null,
        },
      ],
    });

    expect(completeness).toEqual({
      ok: true,
      data: {
        classCount: 4,
        dhkUploaded: 2,
        dhunUploaded: 2,
        completeClassCount: 1,
      },
    });

    if (!summary.ok || !completeness.ok) {
      throw new Error("Expected summary and completeness to succeed.");
    }

    expect(workspace).toEqual({
      ok: true,
      data: {
        rows: summary.data,
        completeness: completeness.data,
      },
    });
  });

  it("AC-AR-003.04 advances lastChangedAt on upload when seeded class change timestamp is ahead of Date.now()", async () => {
    const seededClassId = "40000000-0000-4000-8000-000000000005";
    const seededChangedAt = "2026-12-08T00:00:01.000Z";

    const service = createArchiveService(
      new MemoryArchiveRepository({
        classes: [
          {
            id: seededClassId,
            name: "S2 - MIKG - 2027",
            semester: semester2027Ganjil,
            program: programS2,
            course: courseAlpha,
            lastChangedAt: seededChangedAt,
          },
        ],
        objectStore: new MemoryArchiveObjectStore(),
      }),
    );

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-08T00:00:00.000Z"));

    try {
      const uploadResult = await service.upload(actor, {
        classId: seededClassId,
        kind: "dhk",
        requestId: "80000000-0000-4000-8000-000000000001",
        file: new File([new TextEncoder().encode("%PDF-1.7 seeded clock")], "DHK.pdf", {
          type: "application/pdf",
        }),
      });

      expect(uploadResult).toMatchObject({ ok: true, data: { status: "completed" } });

      const summary = await service.listArchiveSummary(actor, {});

      expect(summary.ok).toBe(true);

      if (!summary.ok || !summary.data[0]?.lastChangedAt) {
        throw new Error("Expected updated lastChangedAt after upload.");
      }

      expect(Date.parse(summary.data[0].lastChangedAt)).toBeGreaterThan(
        Date.parse(seededChangedAt),
      );
    } finally {
      vi.useRealTimers();
    }
  });
});
