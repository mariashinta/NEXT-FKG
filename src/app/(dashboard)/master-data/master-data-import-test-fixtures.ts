import { vi } from "vitest";
import type { ImportPreview, ImportReport } from "@/modules/master-data";

export const validPreview: ImportPreview = {
  valid: 1,
  skipped: 0,
  invalid: 0,
  rows: [
    {
      row: 2,
      identifier: "042111001",
      name: "Sarah Amanda",
      department: null,
      outcome: "valid",
      reason: null,
    },
  ],
};

export const mixedPreview: ImportPreview = {
  valid: 1,
  skipped: 1,
  invalid: 1,
  rows: [
    {
      row: 2,
      identifier: "042111001",
      name: "Sarah Amanda",
      department: null,
      outcome: "valid",
      reason: null,
    },
    {
      row: 3,
      identifier: "042111002",
      name: "Putri Duplikat",
      department: null,
      outcome: "skipped",
      reason: "NIM sudah terdaftar.",
    },
    {
      row: 4,
      identifier: "",
      name: "Tanpa NIM",
      department: null,
      outcome: "failed",
      reason: "NIM wajib diisi.",
    },
  ],
};

export const validLecturerPreview: ImportPreview = {
  valid: 1,
  skipped: 0,
  invalid: 0,
  rows: [
    {
      row: 2,
      identifier: "197805122003121002",
      name: "Prof. Dr. Ahmad Fauzi",
      department: "Konservasi Gigi",
      outcome: "valid",
      reason: null,
    },
  ],
};

export const mixedReport: ImportReport = {
  inserted: 2,
  failed: 2,
  issues: [
    { row: 3, field: "nim", message: "NIM sudah terdaftar." },
    { row: 4, field: "nim", message: "NIM wajib diisi." },
  ],
};

export type ImportErrorBody = { error: { code: string; message: string } };

type StubOptions = {
  preview?: ImportPreview;
  previewError?: ImportErrorBody;
  previewStatus?: number;
  report?: ImportReport;
  reportError?: ImportErrorBody;
  reportStatus?: number;
};

function jsonResponse(
  body: { data: ImportPreview } | { data: ImportReport } | ImportErrorBody,
  status: number,
): Response {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    status,
  });
}

export function stubImportEndpoints(
  options: StubOptions = {},
): ReturnType<typeof vi.fn<typeof fetch>> {
  const request = vi.fn<typeof fetch>(async (input) => {
    if (String(input).endsWith("/preview")) {
      if (options.previewError) {
        return jsonResponse(options.previewError, options.previewStatus ?? 400);
      }

      return jsonResponse({ data: options.preview ?? mixedPreview }, options.previewStatus ?? 200);
    }

    if (options.reportError) {
      return jsonResponse(options.reportError, options.reportStatus ?? 400);
    }

    return jsonResponse({ data: options.report ?? mixedReport }, options.reportStatus ?? 200);
  });

  vi.stubGlobal("fetch", request);

  return request;
}

export function stubPendingFetch() {
  const pending: { url: string; resolve: (response: Response) => void }[] = [];

  const request = vi.fn<typeof fetch>(
    (input) =>
      new Promise<Response>((resolve) => {
        pending.push({ url: String(input), resolve });
      }),
  );

  vi.stubGlobal("fetch", request);

  function complete(
    urlPart: string,
    body: { data: ImportPreview } | { data: ImportReport } | ImportErrorBody,
    status = 200,
  ): void {
    const index = pending.findIndex((entry) => entry.url.endsWith(urlPart));

    if (index < 0) throw new Error(`No pending request for ${urlPart}.`);

    const [entry] = pending.splice(index, 1);
    entry?.resolve(jsonResponse(body, status));
  }

  return { complete, request };
}
