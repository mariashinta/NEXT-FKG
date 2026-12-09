import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import {
  ArchiveRepositoryError,
  MemoryArchiveRepository,
  createArchiveService,
  createArchiveSummaryService,
} from "./index";
import {
  courseAlpha,
  courseBeta,
  programPpdgs,
  programS2,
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

describe("archive summary scope filters and failure handling", () => {
  it("AC-AR-005.01 AC-AR-005.05 filters summary and completeness by semester (including inactive), program, or both, and handles empty matches", async () => {
    const classS2GanjilId = "40000000-0000-4000-8000-000000000011";
    const classPpdgsGanjilId = "40000000-0000-4000-8000-000000000012";
    const classS2GenapInactiveId = "40000000-0000-4000-8000-000000000013";

    const service = createArchiveService(
      new MemoryArchiveRepository({
        classes: [
          {
            id: classS2GanjilId,
            name: "S2 - MIKG - 2027",
            semester: semester2027Ganjil,
            program: programS2,
            course: courseAlpha,
          },
          {
            id: classPpdgsGanjilId,
            name: "PPDGS - KONS - 2027",
            semester: semester2027Ganjil,
            program: programPpdgs,
            course: courseBeta,
          },
          {
            id: classS2GenapInactiveId,
            name: "S2 - MIKG - 2027",
            semester: semester2027Genap,
            program: programS2,
            course: courseAlpha,
          },
        ],
        entries: [
          {
            id: "50000000-0000-4000-8000-000000000011",
            classId: classS2GanjilId,
            kind: "dhk",
            fileName: "DHK_S2.pdf",
            fileSize: 1024,
            fileType: "application/pdf",
            uploadedBy: actor.id,
            createdAt: "2026-12-01T08:00:00.000Z",
            objectKey: `archive/${classS2GanjilId}/op-1`,
          },
          {
            id: "50000000-0000-4000-8000-000000000012",
            classId: classPpdgsGanjilId,
            kind: "dhk",
            fileName: "DHK_PPDGS.pdf",
            fileSize: 1024,
            fileType: "application/pdf",
            uploadedBy: actor.id,
            createdAt: "2026-12-01T09:00:00.000Z",
            objectKey: `archive/${classPpdgsGanjilId}/op-2`,
          },
          {
            id: "50000000-0000-4000-8000-000000000013",
            classId: classPpdgsGanjilId,
            kind: "dhun",
            fileName: "DHUN_PPDGS.pdf",
            fileSize: 1024,
            fileType: "application/pdf",
            uploadedBy: actor.id,
            createdAt: "2026-12-01T10:00:00.000Z",
            objectKey: `archive/${classPpdgsGanjilId}/op-3`,
          },
        ],
      }),
    );

    const bySemester = await service.listArchiveSummary(actor, {
      semesterId: semester2027Ganjil.id.toUpperCase(),
    });

    expect(bySemester).toMatchObject({
      ok: true,
      data: [{ classId: classPpdgsGanjilId }, { classId: classS2GanjilId }],
    });
    await expect(
      service.getCompleteness(actor, { semesterId: semester2027Ganjil.id }),
    ).resolves.toEqual({
      ok: true,
      data: { classCount: 2, dhkUploaded: 2, dhunUploaded: 1, completeClassCount: 1 },
    });

    await expect(
      service.listArchiveSummary(actor, { semesterId: semester2027Genap.id }),
    ).resolves.toMatchObject({
      ok: true,
      data: [{ classId: classS2GenapInactiveId, dhk: "menunggu", dhun: "menunggu" }],
    });

    await expect(
      service.listArchiveSummary(actor, { programId: programS2.id }),
    ).resolves.toMatchObject({
      ok: true,
      data: [{ classId: classS2GanjilId }, { classId: classS2GenapInactiveId }],
    });
    await expect(service.getCompleteness(actor, { programId: programS2.id })).resolves.toEqual({
      ok: true,
      data: { classCount: 2, dhkUploaded: 1, dhunUploaded: 0, completeClassCount: 0 },
    });

    await expect(
      service.listArchiveSummary(actor, {
        semesterId: semester2027Ganjil.id,
        programId: programPpdgs.id,
      }),
    ).resolves.toMatchObject({
      ok: true,
      data: [{ classId: classPpdgsGanjilId, completedKinds: 2 }],
    });
    await expect(
      service.getCompleteness(actor, {
        semesterId: semester2027Ganjil.id,
        programId: programPpdgs.id,
      }),
    ).resolves.toEqual({
      ok: true,
      data: { classCount: 1, dhkUploaded: 1, dhunUploaded: 1, completeClassCount: 1 },
    });

    await expect(
      service.listArchiveSummary(actor, {
        semesterId: semester2027Genap.id,
        programId: programPpdgs.id,
      }),
    ).resolves.toEqual({ ok: true, data: [] });
    await expect(
      service.getCompleteness(actor, {
        semesterId: semester2027Genap.id,
        programId: programPpdgs.id,
      }),
    ).resolves.toEqual({
      ok: true,
      data: { classCount: 0, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 },
    });
  });

  it("maps repository dependency and internal failures without masking them as empty or zero", async () => {
    const unavailableService = createArchiveSummaryService({
      async listArchiveSummary() {
        throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
      },
      async getCompleteness() {
        throw new Error("Unexpected snapshot failure");
      },
      async getWorkspaceSummary() {
        throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
      },
    });

    await expect(unavailableService.listArchiveSummary(actor, {})).resolves.toMatchObject({
      ok: false,
      error: { code: "DEPENDENCY_UNAVAILABLE" },
    });
    await expect(unavailableService.getCompleteness(actor, {})).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR" },
    });
  });
});
