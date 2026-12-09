import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_IMPORT_SIZE_BYTES } from "@/modules/master-data";
import type { ImportReport, MasterDataService } from "@/modules/master-data";
import { scaffoldAdministrator } from "@/modules/identity";
import { failure } from "@/modules/shared";
import { createImportPostHandler } from "./import-handler";

const routeContext = { params: Promise.resolve({ kind: "student" }) };
const localOrigin = "http://127.0.0.1:3000";

function createHandler(service: Pick<MasterDataService, "importMasterRows">) {
  return createImportPostHandler({
    authorize: async () => ({ ok: true, administrator: scaffoldAdministrator }),
    service,
  });
}

function uploadRequest(formData: FormData): Request {
  return new Request(`${localOrigin}/api/master-data/imports/student`, {
    method: "POST",
    headers: { origin: localOrigin },
    body: formData,
  });
}

describe("master data import route handler", () => {
  beforeEach(() => {
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("APP_ORIGIN", localOrigin);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("AC-MD-005.04 rejects a multipart stream once it exceeds the request bound", async () => {
    const oversizedBody = new Uint8Array(MAX_IMPORT_SIZE_BYTES + 65_537);

    const request = new Request(`${localOrigin}/api/master-data/imports/student`, {
      method: "POST",
      headers: {
        origin: localOrigin,
        "content-type": "multipart/form-data; boundary=unused",
      },
      body: oversizedBody,
    });

    const handler = createHandler({
      importMasterRows: async () => failure<ImportReport>("UNEXPECTED", "Should not be called."),
    });

    const response = await handler(request, routeContext);

    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "FILE_TOO_LARGE" },
    });
  });

  it("AC-MD-005.04 rejects multipart fields other than the single file field", async () => {
    const formData = new FormData();
    formData.append("file", new File(["nim,nama\n"], "students.csv", { type: "text/csv" }));
    formData.append("unexpected", "value");
    let imports = 0;

    const handler = createHandler({
      importMasterRows: async () => {
        imports += 1;

        return failure<ImportReport>("UNEXPECTED", "Should not be called.");
      },
    });

    const response = await handler(uploadRequest(formData), routeContext);

    expect(response.status).toBe(400);
    expect(imports).toBe(0);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });
  });

  it.each([
    ["DEPENDENCY_UNAVAILABLE", 503],
    ["FILE_TOO_LARGE", 413],
    ["UNSUPPORTED_FILE_TYPE", 415],
  ])("AC-MD-005.04 maps %s import failures to HTTP %i", async (code, status) => {
    const formData = new FormData();
    formData.append("file", new File(["nim,nama\n"], "students.csv", { type: "text/csv" }));

    const handler = createHandler({
      importMasterRows: async () => failure<ImportReport>(code, "Import failed."),
    });

    const response = await handler(uploadRequest(formData), routeContext);

    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toMatchObject({ error: { code } });
  });

  it("AC-UMUM.01 rejects missing and cross-origin import requests before authorization or service work", async () => {
    const rejectedOrigins: Array<string | null> = [
      null,
      "https://attacker.example",
      "https://127.0.0.1:3000",
    ];

    for (const origin of rejectedOrigins) {
      let authorizeCalls = 0;
      let importCalls = 0;

      const handler = createImportPostHandler({
        authorize: async () => {
          authorizeCalls += 1;

          return { ok: true, administrator: scaffoldAdministrator };
        },
        service: {
          importMasterRows: async () => {
            importCalls += 1;

            return failure<ImportReport>("UNEXPECTED", "Should not be called.");
          },
        },
      });

      const headers = new Headers();

      if (origin !== null) {
        headers.set("origin", origin);
      }

      const formData = new FormData();
      formData.append("file", new File(["nim,nama\n"], "students.csv", { type: "text/csv" }));

      const response = await handler(
        new Request(`${localOrigin}/api/master-data/imports/student`, {
          method: "POST",
          headers,
          body: formData,
        }),
        routeContext,
      );

      expect(response.status).toBe(403);
      expect(response.headers.get("cache-control")).toBe("no-store");
      await expect(response.json()).resolves.toMatchObject({ error: { code: "FORBIDDEN" } });
      expect(authorizeCalls).toBe(0);
      expect(importCalls).toBe(0);
    }
  });

  it("AC-UMUM.01 rejects unauthenticated and non-administrator import requests before service work", async () => {
    const authCases = [
      { status: 401, code: "UNAUTHENTICATED", message: "Sesi tidak berlaku." },
      { status: 403, code: "FORBIDDEN", message: "Akses Administrator diperlukan." },
    ] as const;

    for (const authCase of authCases) {
      let importCalls = 0;

      const handler = createImportPostHandler({
        authorize: async () => ({
          ok: false,
          response: Response.json(
            { error: { code: authCase.code, message: authCase.message } },
            { status: authCase.status, headers: { "Cache-Control": "no-store" } },
          ),
        }),
        service: {
          importMasterRows: async () => {
            importCalls += 1;

            return failure<ImportReport>("UNEXPECTED", "Should not be called.");
          },
        },
      });

      const formData = new FormData();
      formData.append("file", new File(["nim,nama\n"], "students.csv", { type: "text/csv" }));

      const response = await handler(uploadRequest(formData), routeContext);

      expect(response.status).toBe(authCase.status);
      expect(response.headers.get("cache-control")).toBe("no-store");
      await expect(response.json()).resolves.toMatchObject({ error: { code: authCase.code } });
      expect(importCalls).toBe(0);
    }
  });
});
