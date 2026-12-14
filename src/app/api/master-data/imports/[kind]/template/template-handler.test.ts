import { afterEach, describe, expect, it, vi } from "vitest";
import { createMasterDataService } from "@/modules/master-data";
import type { MasterDataService } from "@/modules/master-data";
import { MemoryMasterDataRepository } from "@/modules/master-data/memory-repository";
import { scaffoldAdministrator } from "@/modules/identity";
import { failure } from "@/modules/shared";
import { createImportTemplateGetHandler } from "./template-handler";

describe("import template route handler", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("AC-MD-005.01 serves an authenticated student CSV template in production", async () => {
    vi.stubEnv("APP_ENV", "production");

    const handler = createImportTemplateGetHandler({
      authorize: async () => ({ ok: true, administrator: scaffoldAdministrator }),
      service: createMasterDataService(new MemoryMasterDataRepository()),
    });

    const response = await handler(
      new Request("http://localhost/api/master-data/imports/student/template?format=csv"),
      { params: Promise.resolve({ kind: "student" }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="template-import-mahasiswa.csv"',
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.text()).resolves.toBe(
      "nim,nama,kode_prodi,angkatan,status,email,no_telepon\n",
    );
  });

  it("AC-UMUM.01 rejects unauthenticated and non-administrator template requests before reading service", async () => {
    const authCases = [
      { status: 401, code: "UNAUTHENTICATED", message: "Sesi tidak berlaku." },
      { status: 403, code: "FORBIDDEN", message: "Akses Administrator diperlukan." },
    ] as const;

    for (const authCase of authCases) {
      const getImportTemplate = vi.fn<MasterDataService["getImportTemplate"]>(async () =>
        failure("DEPENDENCY_UNAVAILABLE", "should not run"),
      );

      const handler = createImportTemplateGetHandler({
        authorize: async () => ({
          ok: false,
          response: Response.json(
            { error: { code: authCase.code, message: authCase.message } },
            { status: authCase.status, headers: { "Cache-Control": "no-store" } },
          ),
        }),
        service: { getImportTemplate },
      });

      const response = await handler(
        new Request("http://localhost/api/master-data/imports/student/template?format=csv"),
        { params: Promise.resolve({ kind: "student" }) },
      );

      expect(response.status).toBe(authCase.status);
      expect(response.headers.get("cache-control")).toBe("no-store");
      await expect(response.json()).resolves.toMatchObject({
        error: { code: authCase.code },
      });
      expect(getImportTemplate).not.toHaveBeenCalled();
    }
  });

  it("AC-UMUM.01 rejects invalid or duplicate template parameters with Cache-Control no-store", async () => {
    const getImportTemplate = vi.fn<MasterDataService["getImportTemplate"]>(async () =>
      failure("DEPENDENCY_UNAVAILABLE", "should not run"),
    );

    const handler = createImportTemplateGetHandler({
      authorize: async () => ({ ok: true, administrator: scaffoldAdministrator }),
      service: { getImportTemplate },
    });

    const invalidCases = [
      { kind: "admin", url: "http://localhost/api/master-data/imports/admin/template?format=csv" },
      {
        kind: "student",
        url: "http://localhost/api/master-data/imports/student/template?format=pdf",
      },
      {
        kind: "student",
        url: "http://localhost/api/master-data/imports/student/template?format=csv&format=xlsx",
      },
    ];

    for (const invalidCase of invalidCases) {
      const response = await handler(new Request(invalidCase.url), {
        params: Promise.resolve({ kind: invalidCase.kind }),
      });

      expect(response.status).toBe(400);
      expect(response.headers.get("cache-control")).toBe("no-store");
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "VALIDATION_ERROR" },
      });
    }

    expect(getImportTemplate).not.toHaveBeenCalled();
  });

  it("AC-UMUM.01 maps template rendering rejections through the real service to 503 JSON with no-store", async () => {
    class FailingTemplateRepository extends MemoryMasterDataRepository {
      override async getImportTemplate(): Promise<never> {
        throw new Error("XLSX buffer write failed");
      }
    }

    const handler = createImportTemplateGetHandler({
      authorize: async () => ({ ok: true, administrator: scaffoldAdministrator }),
      service: createMasterDataService(new FailingTemplateRepository()),
    });

    const response = await handler(
      new Request("http://localhost/api/master-data/imports/student/template?format=xlsx"),
      { params: Promise.resolve({ kind: "student" }) },
    );

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({
      error: {
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Templat impor tidak dapat dibuat. Coba lagi nanti.",
      },
    });
  });
});
