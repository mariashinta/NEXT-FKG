import { z } from "zod";
import { parseDownloadFileName, triggerBlobDownload } from "@/components/download-file";
import type { ArchiveScope } from "@/modules/archive/client";
import type { ApiError } from "@/modules/shared";

const DEFAULT_EXPORT_FILENAME = "rekap-arsip.csv";
const EXPORT_UNAVAILABLE_MESSAGE = "Rekap arsip belum dapat diekspor. Coba lagi.";

const errorResponseSchema = z.object({
  error: z.object({
    code: z.string().min(1),
    message: z.string().min(1),
  }),
});

export type ArchiveSummaryExportResult = { ok: true } | { ok: false; error: ApiError };

function buildScopedUrl(basePath: string, scope: ArchiveScope): string {
  const params = new URLSearchParams();

  if (scope.semesterId) params.set("semesterId", scope.semesterId);

  if (scope.programId) params.set("programId", scope.programId);

  const query = params.toString();

  return query.length > 0 ? `${basePath}?${query}` : basePath;
}

/** Build the `/arsip/verifikasi` route URL preserving active semester and program filters. */
export function buildArchiveSummaryPageHref(scope: ArchiveScope): string {
  return buildScopedUrl("/arsip/verifikasi", scope);
}

/** Build the `/api/archive/summary/export` URL matching the active summary scope. */
export function buildArchiveSummaryExportUrl(scope: ArchiveScope): string {
  return buildScopedUrl("/api/archive/summary/export", scope);
}

function fallbackExportErrorForStatus(status: number): ApiError {
  if (status === 400) {
    return { code: "VALIDATION_ERROR", message: "Cakupan filter arsip tidak sah." };
  }

  if (status === 401 || status === 403) {
    return { code: "UNAUTHENTICATED", message: "Sesi Administrator berakhir. Masuk kembali." };
  }

  if (status === 503) {
    return { code: "DEPENDENCY_UNAVAILABLE", message: EXPORT_UNAVAILABLE_MESSAGE };
  }

  return { code: "INTERNAL_ERROR", message: EXPORT_UNAVAILABLE_MESSAGE };
}

async function parseExportError(response: Response): Promise<ApiError> {
  try {
    const body: unknown = await response.json();
    const parsed = errorResponseSchema.safeParse(body);

    if (parsed.success) return parsed.data.error;
  } catch {
    // Fall back to status-mapped export error when server response is non-JSON.
  }

  return fallbackExportErrorForStatus(response.status);
}

/** Request the scoped archive summary CSV and trigger a browser download on success. */
export async function fetchArchiveSummaryExport(
  exportUrl: string,
): Promise<ArchiveSummaryExportResult> {
  let response: Response;

  try {
    response = await fetch(exportUrl, { cache: "no-store", credentials: "same-origin" });
  } catch {
    return {
      ok: false,
      error: { code: "DEPENDENCY_UNAVAILABLE", message: EXPORT_UNAVAILABLE_MESSAGE },
    };
  }

  if (response.redirected) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Sesi Administrator berakhir. Masuk kembali." },
    };
  }

  if (!response.ok) {
    return { ok: false, error: await parseExportError(response) };
  }

  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";

  if (contentType.includes("text/html")) {
    return {
      ok: false,
      error: { code: "DEPENDENCY_UNAVAILABLE", message: EXPORT_UNAVAILABLE_MESSAGE },
    };
  }

  let blob: Blob;

  try {
    blob = await response.blob();
  } catch {
    return {
      ok: false,
      error: { code: "DEPENDENCY_UNAVAILABLE", message: EXPORT_UNAVAILABLE_MESSAGE },
    };
  }

  if (blob.size === 0) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Berkas rekap arsip kosong. Coba lagi." },
    };
  }

  const fileName = parseDownloadFileName(
    response.headers.get("content-disposition"),
    DEFAULT_EXPORT_FILENAME,
  );

  triggerBlobDownload(blob, fileName);

  return { ok: true };
}
