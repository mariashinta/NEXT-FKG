import { describe, expect, it } from "vitest";
import {
  ArchiveRepositoryError,
  MemoryArchiveRepository,
  createArchiveSummaryService,
} from "@/modules/archive";
import {
  courseAlpha,
  courseBeta,
  programPpdgs,
  programS2,
  semester2027Ganjil,
  semester2027Genap,
} from "@/modules/archive/summary-test-fixtures";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { createArchiveSummaryExportGetHandler } from "./export-handler";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;

function createHandlerFixture() {
  const classS2Id = "40000000-0000-4000-8000-000000000401";
  const classPpdgsId = "40000000-0000-4000-8000-000000000402";

  const repository = new MemoryArchiveRepository({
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
        semester: semester2027Genap,
        program: programPpdgs,
        course: courseBeta,
      },
    ],
    entries: [
      {
        id: "50000000-0000-4000-8000-000000000401",
        classId: classS2Id,
        kind: "dhk",
        fileName: "DHK.pdf",
        fileSize: 1024,
        fileType: "application/pdf",
        uploadedBy: actor.id,
        createdAt: "2026-12-01T08:00:00.000Z",
        objectKey: `archive/${classS2Id}/op-1`,
      },
    ],
  });

  return createArchiveSummaryExportGetHandler({
    authorize: async () => ({ ok: true, administrator: actor }),
    service: createArchiveSummaryService(repository),
  });
}

describe("archive summary export route handler", () => {
  it("AC-AR-005.01 AC-AR-005.04 AC-AR-005.05 serves private CSV downloads for unfiltered, filtered, and empty scopes", async () => {
    const handler = createHandlerFixture();

    const allResponse = await handler(new Request("http://localhost/api/archive/summary/export"));

    expect(allResponse.status).toBe(200);
    expect(allResponse.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(allResponse.headers.get("Content-Disposition")).toBe(
      'attachment; filename="rekap-arsip.csv"',
    );
    expect(allResponse.headers.get("Cache-Control")).toBe("no-store");
    expect(allResponse.headers.get("X-Content-Type-Options")).toBe("nosniff");
    await expect(allResponse.text()).resolves.toBe(
      [
        "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan",
        "Ganjil 2027/2028,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 2027,Sudah Unggah,Menunggu,50%",
        "Genap 2027/2028,Konservasi Gigi,PPDGS - KONS - 2027,Menunggu,Menunggu,0%",
        "",
      ].join("\n"),
    );

    const filteredResponse = await handler(
      new Request(
        `http://localhost/api/archive/summary/export?semesterId=${semester2027Ganjil.id}&programId=${programS2.id}`,
      ),
    );

    expect(filteredResponse.status).toBe(200);
    await expect(filteredResponse.text()).resolves.toBe(
      [
        "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan",
        "Ganjil 2027/2028,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 2027,Sudah Unggah,Menunggu,50%",
        "",
      ].join("\n"),
    );

    const emptyResponse = await handler(
      new Request(
        `http://localhost/api/archive/summary/export?semesterId=${semester2027Ganjil.id}&programId=${programPpdgs.id}`,
      ),
    );

    expect(emptyResponse.status).toBe(200);
    expect(emptyResponse.headers.get("Cache-Control")).toBe("no-store");
    await expect(emptyResponse.text()).resolves.toBe(
      "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan\n",
    );
  });

  it("AC-AR-005.01 rejects unauthenticated callers, invalid filters, and maps dependency and internal failures", async () => {
    const handler = createHandlerFixture();

    const unauthenticatedHandler = createArchiveSummaryExportGetHandler({
      authorize: async () => ({
        ok: false,
        response: Response.json(
          { error: { code: "UNAUTHENTICATED", message: "Sesi tidak berlaku." } },
          { status: 401, headers: { "Cache-Control": "no-store" } },
        ),
      }),
      service: createArchiveSummaryService(new MemoryArchiveRepository()),
    });

    const unauthenticated = await unauthenticatedHandler(
      new Request("http://localhost/api/archive/summary/export"),
    );

    expect(unauthenticated.status).toBe(401);
    expect(unauthenticated.headers.get("Cache-Control")).toBe("no-store");

    const forbiddenHandler = createArchiveSummaryExportGetHandler({
      authorize: async () => ({
        ok: false,
        response: Response.json(
          { error: { code: "FORBIDDEN", message: "Akses ditolak." } },
          { status: 403, headers: { "Cache-Control": "no-store" } },
        ),
      }),
      service: createArchiveSummaryService(new MemoryArchiveRepository()),
    });

    const forbidden = await forbiddenHandler(
      new Request("http://localhost/api/archive/summary/export"),
    );

    expect(forbidden.status).toBe(403);
    expect(forbidden.headers.get("Cache-Control")).toBe("no-store");

    const invalidRequests = [
      "http://localhost/api/archive/summary/export?semesterId=not-a-uuid",
      "http://localhost/api/archive/summary/export?programId=bad",
      "http://localhost/api/archive/summary/export?semesterId=",
      `http://localhost/api/archive/summary/export?semesterId=${semester2027Ganjil.id}&semesterId=${semester2027Genap.id}`,
    ];

    for (const url of invalidRequests) {
      const response = await handler(new Request(url));

      expect(response.status).toBe(400);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "VALIDATION_ERROR" },
      });
    }

    const unavailableHandler = createArchiveSummaryExportGetHandler({
      authorize: async () => ({ ok: true, administrator: actor }),
      service: createArchiveSummaryService({
        async listArchiveSummary() {
          throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
        },
        async getCompleteness() {
          throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
        },
        async getWorkspaceSummary() {
          throw new ArchiveRepositoryError("DEPENDENCY_UNAVAILABLE");
        },
      }),
    });

    const unavailable = await unavailableHandler(
      new Request("http://localhost/api/archive/summary/export"),
    );

    expect(unavailable.status).toBe(503);
    expect(unavailable.headers.get("Cache-Control")).toBe("no-store");
    await expect(unavailable.json()).resolves.toMatchObject({
      error: { code: "DEPENDENCY_UNAVAILABLE" },
    });

    const failingHandler = createArchiveSummaryExportGetHandler({
      authorize: async () => ({ ok: true, administrator: actor }),
      service: createArchiveSummaryService({
        async listArchiveSummary() {
          throw new Error("CSV generation crash");
        },
        async getCompleteness() {
          throw new Error("CSV generation crash");
        },
        async getWorkspaceSummary() {
          throw new Error("CSV generation crash");
        },
      }),
    });

    const internalError = await failingHandler(
      new Request("http://localhost/api/archive/summary/export"),
    );

    expect(internalError.status).toBe(500);
    expect(internalError.headers.get("Cache-Control")).toBe("no-store");
    await expect(internalError.json()).resolves.toMatchObject({
      error: { code: "INTERNAL_ERROR" },
    });
  });

  it("AC-UI-001.11 filters exported CSV by search and status query parameters and rejects invalid status", async () => {
    const handler = createHandlerFixture();

    const filtered = await handler(
      new Request(
        "http://localhost/api/archive/summary/export?search=metodologi&status=dhk-uploaded",
      ),
    );

    expect(filtered.status).toBe(200);
    await expect(filtered.text()).resolves.toBe(
      [
        "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan",
        "Ganjil 2027/2028,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 2027,Sudah Unggah,Menunggu,50%",
        "",
      ].join("\n"),
    );

    const noMatch = await handler(
      new Request("http://localhost/api/archive/summary/export?status=complete"),
    );

    expect(noMatch.status).toBe(200);
    await expect(noMatch.text()).resolves.toBe(
      "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan\n",
    );

    const singleEmpty = await handler(
      new Request("http://localhost/api/archive/summary/export?search=&status="),
    );

    expect(singleEmpty.status).toBe(200);

    for (const badUrl of [
      "http://localhost/api/archive/summary/export?status=invalid",
      "http://localhost/api/archive/summary/export?status=complete&status=incomplete",
      "http://localhost/api/archive/summary/export?status=&status=complete",
      "http://localhost/api/archive/summary/export?search=a&search=b",
      "http://localhost/api/archive/summary/export?search=&search=metodologi",
    ]) {
      const response = await handler(new Request(badUrl));

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "VALIDATION_ERROR" },
      });
    }
  });
});
