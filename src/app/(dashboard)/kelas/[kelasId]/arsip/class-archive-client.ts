import { z } from "zod";
import type { ArchiveMutation } from "@/modules/archive/client";
import {
  ARCHIVE_FORMAT_AND_SIZE_GUIDE,
  ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
} from "@/modules/archive/client";
import { failure, success, type ApiError, type Result } from "@/modules/shared";
import type { ClassArchiveUploadInput } from "./class-archive-types";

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

  if (status === 502 || status === 504) {
    return {
      code: "UPLOAD_RESULT_UNKNOWN",
      message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
    };
  }

  return {
    code: "STORAGE_UNAVAILABLE",
    message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
  };
}

async function parseErrorResult(response: Response): Promise<Result<ArchiveMutation>> {
  try {
    const body: unknown = await response.json();
    const parsed = archiveErrorPayloadSchema.safeParse(body);

    if (parsed.success) {
      return failure(parsed.data.error.code, parsed.data.error.message);
    }
  } catch {
    // Fall back to status-based error messages when the server returned a non-JSON body.
  }

  const fallback = fallbackUploadError(response.status);

  return failure(fallback.code, fallback.message);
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

  if (!response.ok) {
    return parseErrorResult(response);
  }

  try {
    const body: unknown = await response.json();
    const parsed = archiveMutationPayloadSchema.safeParse(body);

    if (!parsed.success) {
      return failure("INTERNAL_ERROR", ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE);
    }

    return success(parsed.data.data);
  } catch {
    return failure("UPLOAD_RESULT_UNKNOWN", ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE);
  }
}
