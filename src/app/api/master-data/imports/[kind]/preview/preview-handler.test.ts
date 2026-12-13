import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ImportPreview, MasterDataService } from "@/modules/master-data";
import { scaffoldAdministrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import { createImportPreviewHandler } from "./preview-handler";

const routeContext = { params: Promise.resolve({ kind: "student" }) };
const localOrigin = "http://127.0.0.1:3000";

const preview: ImportPreview = {
  valid: 1,
  skipped: 1,
  invalid: 0,
  rows: [
    {
      row: 2,
      identifier: "042111001",
      name: "Sarah",
      department: null,
      outcome: "valid",
      reason: null,
    },
    {
      row: 3,
      identifier: "042111001",
      name: "Duplikat",
      department: null,
      outcome: "skipped",
      reason: "NIM sudah terdaftar.",
    },
  ],
};

function createHandler(service: Pick<MasterDataService, "previewMasterRows">) {
  return createImportPreviewHandler({
    authorize: async () => ({ ok: true, administrator: scaffoldAdministrator }),
    service,
  });
}

function uploadRequest(origin = localOrigin): Request {
  const formData = new FormData();
  formData.append("file", new File(["nim,nama\n"], "students.csv", { type: "text/csv" }));

  return new Request(`${localOrigin}/api/master-data/imports/student/preview`, {
    method: "POST",
    headers: { origin },
    body: formData,
  });
}

describe("master data import preview route handler", () => {
  beforeEach(() => {
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("APP_ORIGIN", localOrigin);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("AC-UI-001.07 returns the row validation preview", async () => {
    let previewedKind = "";

    const handler = createHandler({
      previewMasterRows: async (_actor, kind) => {
        previewedKind = kind;

        return success(preview);
      },
    });

    const response = await handler(uploadRequest(), routeContext);

    expect(response.status).toBe(200);
    expect(previewedKind).toBe("student");
    await expect(response.json()).resolves.toEqual({ data: preview });
  });

  it("AC-UI-001.07 maps a rejected file to a validation error", async () => {
    const handler = createHandler({
      previewMasterRows: async () =>
        failure("VALIDATION_ERROR", "Kolom wajib tidak lengkap atau berulang."),
    });

    const response = await handler(uploadRequest(), routeContext);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });
  });

  it("AC-UI-001.07 rejects a cross-origin preview request", async () => {
    let previewed = false;

    const handler = createHandler({
      previewMasterRows: async () => {
        previewed = true;

        return success(preview);
      },
    });

    const response = await handler(uploadRequest("https://evil.example"), routeContext);

    expect(response.status).toBe(403);
    expect(previewed).toBe(false);
  });
});
