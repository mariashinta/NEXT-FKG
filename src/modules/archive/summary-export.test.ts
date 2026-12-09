import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import type { Download, Result } from "@/modules/shared";
import {
  ArchiveRepositoryError,
  MemoryArchiveObjectStore,
  MemoryArchiveRepository,
  createArchiveService,
  createArchiveSummaryService,
} from "./index";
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

function expectCsvDownload(result: Result<Download>): string {
  expect(result.ok).toBe(true);

  if (!result.ok) {
    throw new Error("Expected CSV download result.");
  }

  expect(result.data.contentType).toBe("text/csv; charset=utf-8");
  expect(result.data.fileName).toBe("rekap-arsip.csv");

  return new TextDecoder("utf-8", { ignoreBOM: true }).decode(result.data.bytes);
}

describe("archive summary CSV export", () => {
  it("AC-AR-005.04 AC-AR-005.05 exports ordered CSV rows with 0%, 50%, 100% completeness and header-only CSV when empty", async () => {
    const emptyService = createArchiveService(new MemoryArchiveRepository());
    const emptyCsv = expectCsvDownload(await emptyService.exportArchiveSummary(actor, {}));

    expect(emptyCsv).toBe("Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan\n");

    const classOlderId = "40000000-0000-4000-8000-000000000101";
    const classGenapId = "40000000-0000-4000-8000-000000000102";
    const classTieLowId = "40000000-0000-4000-8000-000000000103";
    const classTieHighId = "40000000-0000-4000-8000-000000000104";

    const service = createArchiveService(
      new MemoryArchiveRepository({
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
            id: "50000000-0000-4000-8000-000000000101",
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
            id: "50000000-0000-4000-8000-000000000102",
            classId: classTieLowId,
            kind: "dhun",
            fileName: "DHUN_1.pdf",
            fileSize: 1024,
            fileType: "application/pdf",
            uploadedBy: actor.id,
            createdAt: "2026-12-02T08:00:00.000Z",
            objectKey: `archive/${classTieLowId}/op-2`,
          },
          {
            id: "50000000-0000-4000-8000-000000000103",
            classId: classGenapId,
            kind: "dhun",
            fileName: "DHUN_Genap.png",
            fileSize: 1024,
            fileType: "image/png",
            uploadedBy: actor.id,
            createdAt: "2026-12-03T08:00:00.000Z",
            objectKey: `archive/${classGenapId}/op-3`,
          },
        ],
      }),
    );

    const populatedCsv = expectCsvDownload(await service.exportArchiveSummary(actor, {}));

    expect(populatedCsv).toBe(
      [
        "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan",
        "Ganjil 2027/2028,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 2027,Sudah Unggah,Sudah Unggah,100%",
        "Ganjil 2027/2028,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 2027,Menunggu,Menunggu,0%",
        "Genap 2027/2028,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 2027,Menunggu,Sudah Unggah,50%",
        "Genap 2026/2027,Konservasi Gigi,PPDGS - KONS - 2026,Menunggu,Menunggu,0%",
        "",
      ].join("\n"),
    );
  });

  it("AC-AR-005.01 AC-AR-005.03 AC-AR-005.05 filters by semester and program, reflects mutations from fresh snapshots, and rejects invalid scopes or failures", async () => {
    const objectStore = new MemoryArchiveObjectStore();
    const classS2Id = "40000000-0000-4000-8000-000000000201";
    const classPpdgsId = "40000000-0000-4000-8000-000000000202";
    const classInactiveId = "40000000-0000-4000-8000-000000000203";

    const service = createArchiveService(
      new MemoryArchiveRepository({
        objectStore,
        classes: [
          {
            id: classS2Id,
            name: "S2 - MIKG - 2027",
            semester: semester2027Ganjil,
            program: programS2,
            course: courseAlpha,
          },
          {
            id: classPpdgsId,
            name: "PPDGS - KONS - 2027",
            semester: semester2027Ganjil,
            program: programPpdgs,
            course: courseBeta,
          },
          {
            id: classInactiveId,
            name: "S2 - MIKG - 2027",
            semester: semester2027Genap,
            program: programS2,
            course: courseAlpha,
          },
        ],
      }),
    );

    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);

    const uploadDhk = await service.upload(actor, {
      classId: classS2Id,
      kind: "dhk",
      requestId: "60000000-0000-4000-8000-000000000201",
      file: new File([pdfBytes], "DHK.pdf", { type: "application/pdf" }),
    });

    expect(uploadDhk).toMatchObject({ ok: true, data: { status: "completed" } });

    const bySemesterCsv = expectCsvDownload(
      await service.exportArchiveSummary(actor, {
        semesterId: semester2027Ganjil.id.toUpperCase(),
      }),
    );

    expect(bySemesterCsv).toBe(
      [
        "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan",
        "Ganjil 2027/2028,Konservasi Gigi,PPDGS - KONS - 2027,Menunggu,Menunggu,0%",
        "Ganjil 2027/2028,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 2027,Sudah Unggah,Menunggu,50%",
        "",
      ].join("\n"),
    );

    const byCombinedCsv = expectCsvDownload(
      await service.exportArchiveSummary(actor, {
        semesterId: semester2027Ganjil.id,
        programId: programS2.id,
      }),
    );

    expect(byCombinedCsv).toBe(
      [
        "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan",
        "Ganjil 2027/2028,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 2027,Sudah Unggah,Menunggu,50%",
        "",
      ].join("\n"),
    );

    const uploadDhun = await service.upload(actor, {
      classId: classS2Id,
      kind: "dhun",
      requestId: "60000000-0000-4000-8000-000000000202",
      file: new File([pdfBytes], "DHUN.pdf", { type: "application/pdf" }),
    });

    expect(uploadDhun).toMatchObject({ ok: true, data: { status: "completed" } });

    const afterDhunCsv = expectCsvDownload(
      await service.exportArchiveSummary(actor, { programId: programS2.id }),
    );

    expect(afterDhunCsv).toBe(
      [
        "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan",
        "Ganjil 2027/2028,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 2027,Sudah Unggah,Sudah Unggah,100%",
        "Genap 2027/2028,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 2027,Menunggu,Menunggu,0%",
        "",
      ].join("\n"),
    );

    if (!uploadDhk.ok || uploadDhk.data.status !== "completed") {
      throw new Error("Expected completed DHK upload.");
    }

    await service.remove(actor, {
      classId: classS2Id,
      archiveId: uploadDhk.data.archiveId,
      requestId: "60000000-0000-4000-8000-000000000203",
    });

    const afterRemoveCsv = expectCsvDownload(
      await service.exportArchiveSummary(actor, {
        semesterId: semester2027Ganjil.id,
        programId: programS2.id,
      }),
    );

    expect(afterRemoveCsv).toBe(
      [
        "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan",
        "Ganjil 2027/2028,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 2027,Menunggu,Sudah Unggah,50%",
        "",
      ].join("\n"),
    );

    const emptyMatchCsv = expectCsvDownload(
      await service.exportArchiveSummary(actor, {
        semesterId: semester2027Genap.id,
        programId: programPpdgs.id,
      }),
    );

    expect(emptyMatchCsv).toBe("Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan\n");

    await expect(
      service.exportArchiveSummary(actor, { semesterId: "not-a-uuid" }),
    ).resolves.toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: [expect.objectContaining({ field: "semesterId" })],
      },
    });

    const failingService = createArchiveSummaryService({
      async listArchiveSummary() {
        throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
      },
      async getCompleteness() {
        throw new ArchiveRepositoryError("INTERNAL_ERROR");
      },
      async getWorkspaceSummary() {
        throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
      },
    });

    await expect(failingService.exportArchiveSummary(actor, {})).resolves.toMatchObject({
      ok: false,
      error: { code: "DEPENDENCY_UNAVAILABLE" },
    });
  });
});
