import { z } from "zod";
import type { ArchiveEntry, ArchiveMutation } from "@/modules/archive/client";
import {
  ARCHIVE_FORMAT_AND_SIZE_GUIDE,
  ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
} from "@/modules/archive/client";
import { failure, success, type ApiError, type Result } from "@/modules/shared";
import type {
  ArchivePreviewContent,
  ClassArchivePreviewInput,
  ClassArchiveUploadInput,
} from "./class-archive-types";

const ARCHIVE_PREVIEW_UNAVAILABLE_MESSAGE = "Berkas arsip tidak dapat dibuka. Coba lagi.";

const allowedPreviewContentTypes = new Set<string>(["application/pdf", "image/jpeg", "image/png"]);

const archiveMutationPayloadSchema = z.object({
  data: z.discriminatedUnion("status", [
    z.object({ status: z.literal("completed"), archiveId: z.uuid() }),
    z.object({ status: z.literal("pending"), requestId: z.uuid() }),
    z.object({
      status: z.literal("failed"),
      code: z.string().min(1),
      message: z.string().min(1),
    }),
  ]),
});

const archiveErrorPayloadSchema = z.object({
  error: z.object({
    code: z.string().min(1),
    message: z.string().min(1),
  }),
});

function fallbackUploadError(status: number): ApiError {
  if (status === 401 || status === 403) {
    return { code: "UNAUTHENTICATED", message: "Sesi Administrator berakhir. Masuk kembali." };
  }

  if (status === 413) {
    return {
      code: "FILE_TOO_LARGE",
      message: `Ukuran berkas melebihi batas maksimal 5 MB. ${ARCHIVE_FORMAT_AND_SIZE_GUIDE}`,
    };
  }

  if (status === 415) {
    return {
      code: "UNSUPPORTED_FILE_TYPE",
      message: `Format berkas tidak didukung. ${ARCHIVE_FORMAT_AND_SIZE_GUIDE}`,
    };
  }

  return {
    code: "STORAGE_UNAVAILABLE",
    message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
  };
}

function fallbackPreviewError(status: number): ApiError {
  if (status === 401) {
    return { code: "UNAUTHENTICATED", message: "Sesi Administrator berakhir. Masuk kembali." };
  }

  if (status === 403) {
    return { code: "FORBIDDEN", message: "Akses pratinjau arsip ditolak." };
  }

  if (status === 404) {
    return { code: "NOT_FOUND", message: "Kelas atau berkas arsip tidak ditemukan." };
  }

  if (status === 409) {
    return {
      code: "ARCHIVE_DELETE_PENDING",
      message: "Penghapusan berkas arsip sedang diperiksa.",
    };
  }

  return {
    code: "STORAGE_UNAVAILABLE",
    message: ARCHIVE_PREVIEW_UNAVAILABLE_MESSAGE,
  };
}

async function parseErrorResult<T>(
  response: Response,
  fallbackForStatus: (status: number) => ApiError,
): Promise<Result<T>> {
  try {
    const body: unknown = await response.json();
    const parsed = archiveErrorPayloadSchema.safeParse(body);

    if (parsed.success) {
      return failure(parsed.data.error.code, parsed.data.error.message);
    }
  } catch {
    // Fall back to status-based error messages when the server returned a non-JSON body.
  }

  const fallback = fallbackForStatus(response.status);

  return failure(fallback.code, fallback.message);
}

function isAllowedPreviewContentType(value: string): value is ArchiveEntry["fileType"] {
  return allowedPreviewContentTypes.has(value);
}

function resolvePreviewContentType(
  response: Response,
  fallbackType: ArchiveEntry["fileType"],
): ArchiveEntry["fileType"] | null {
  const rawContentType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();

  if (!rawContentType) return fallbackType;

  return isAllowedPreviewContentType(rawContentType) ? rawContentType : null;
}

/** Upload an archive document via the multipart route handler and map the contract envelope. */
export async function uploadClassArchive(
  input: ClassArchiveUploadInput,
): Promise<Result<ArchiveMutation>> {
  const formData = new FormData();
  formData.set("kind", input.kind);
  formData.set("requestId", input.requestId);
  formData.set("file", input.file);

  let response: Response;

  try {
    response = await fetch(`/api/classes/${input.classId}/archives`, {
      method: "POST",
      body: formData,
      cache: "no-store",
      credentials: "same-origin",
    });
  } catch {
    return failure("UPLOAD_RESULT_UNKNOWN", ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE);
  }

  if (response.status === 502 || response.status === 504) {
    return failure("UPLOAD_RESULT_UNKNOWN", ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE);
  }

  if (!response.ok) {
    return parseErrorResult(response, fallbackUploadError);
  }

  try {
    const body: unknown = await response.json();
    const parsed = archiveMutationPayloadSchema.safeParse(body);

    if (!parsed.success) {
      return failure("UPLOAD_RESULT_UNKNOWN", ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE);
    }

    return success(parsed.data.data);
  } catch {
    return failure("UPLOAD_RESULT_UNKNOWN", ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE);
  }
}

/** Load an authorized private archive preview as a revocable blob URL. */
export async function loadClassArchivePreview(
  input: ClassArchivePreviewInput,
): Promise<Result<ArchivePreviewContent>> {
  let response: Response;

  try {
    response = await fetch(`/api/classes/${input.classId}/archives/${input.archiveId}/preview`, {
      cache: "no-store",
      credentials: "same-origin",
    });
  } catch {
    return failure("STORAGE_UNAVAILABLE", ARCHIVE_PREVIEW_UNAVAILABLE_MESSAGE);
  }

  if (response.redirected) {
    return failure("UNAUTHENTICATED", "Sesi Administrator berakhir. Masuk kembali.");
  }

  if (!response.ok) {
    return parseErrorResult(response, fallbackPreviewError);
  }

  const contentType = resolvePreviewContentType(response, input.fileType);

  if (!contentType) {
    return failure("STORAGE_UNAVAILABLE", ARCHIVE_PREVIEW_UNAVAILABLE_MESSAGE);
  }

  let blob: Blob;

  try {
    blob = await response.blob();
  } catch {
    return failure("STORAGE_UNAVAILABLE", ARCHIVE_PREVIEW_UNAVAILABLE_MESSAGE);
  }

  if (blob.size === 0) {
    return failure("STORAGE_UNAVAILABLE", ARCHIVE_PREVIEW_UNAVAILABLE_MESSAGE);
  }

  const previewBlob = blob.type === contentType ? blob : new Blob([blob], { type: contentType });
  const url = URL.createObjectURL(previewBlob);

  return success({
    url,
    contentType,
    revoke: () => {
      URL.revokeObjectURL?.(url);
    },
  });
}
