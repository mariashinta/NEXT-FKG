import { afterEach, describe, expect, it, vi } from "vitest";
import { createMasterDataService, MemoryMasterDataRepository } from "@/modules/master-data";
import { scaffoldAdministrator } from "@/modules/identity";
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
    await expect(response.text()).resolves.toBe(
      "nim,nama,kode_prodi,angkatan,status,email,no_telepon\n",
    );
  });
});
