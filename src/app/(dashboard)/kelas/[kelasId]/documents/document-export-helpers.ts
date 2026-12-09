import { z } from "zod";
import { parseDownloadFileName, triggerBlobDownload } from "@/components/download-file";
import type { DocumentRequest, DownloadFormat } from "@/modules/operational-documents";
import type { ApiError } from "@/modules/shared";

export { parseDownloadFileName, triggerBlobDownload };

const errorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});

export type DownloadAttemptResult = { ok: true } | { ok: false; error: ApiError };

export function buildDocumentDownloadUrl(request: DocumentRequest, format: DownloadFormat): string {
  const params = new URLSearchParams({ format });

  if (request.kind === "dhun") params.set("examType", request.examType);

  return `/api/classes/${request.classId}/documents/${request.kind}?${params.toString()}`;
}

function fallbackErrorForStatus(status: number): ApiError {
  if (status === 422) {
    return { code: "EMPTY_ROSTER", message: "Kelas belum memiliki peserta aktif." };
  }

  if (status === 401 || status === 403) {
    return { code: "UNAUTHENTICATED", message: "Sesi Administrator berakhir. Masuk kembali." };
  }

  if (status === 404) {
    return { code: "NOT_FOUND", message: "Kelas tidak ditemukan." };
  }

  if (status === 503) {
    return { code: "DEPENDENCY_UNAVAILABLE", message: "Layanan dokumen belum siap. Coba lagi." };
  }

  return { code: "INTERNAL_ERROR", message: "Dokumen belum dapat diunduh. Coba lagi." };
}

export async function parseDownloadErrorResponse(response: Response): Promise<ApiError> {
  try {
    const body: unknown = await response.json();
    const parsed = errorResponseSchema.safeParse(body);

    if (parsed.success) return parsed.data.error;
  } catch {
    // Non-JSON error bodies fall back to status-mapped messages.
  }

  return fallbackErrorForStatus(response.status);
}

export async function fetchDocumentDownload(
  downloadUrl: string,
  fallbackFileName: string,
): Promise<DownloadAttemptResult> {
  let response: Response;

  try {
    response = await fetch(downloadUrl, { cache: "no-store", credentials: "same-origin" });
  } catch {
    return {
      ok: false,
      error: { code: "DEPENDENCY_UNAVAILABLE", message: "Dokumen belum dapat diunduh. Coba lagi." },
    };
  }

  if (!response.ok) {
    return { ok: false, error: await parseDownloadErrorResponse(response) };
  }

  let blob: Blob;

  try {
    blob = await response.blob();
  } catch {
    return {
      ok: false,
      error: {
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Unduhan terputus sebelum selesai. Coba lagi.",
      },
    };
  }

  if (blob.size === 0) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Berkas unduhan kosong. Coba lagi." },
    };
  }

  const fileName = parseDownloadFileName(
    response.headers.get("content-disposition"),
    fallbackFileName,
  );

  triggerBlobDownload(blob, fileName);

  return { ok: true };
}
