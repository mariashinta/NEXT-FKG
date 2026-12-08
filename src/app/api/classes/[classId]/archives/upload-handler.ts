import {
  MAX_ARCHIVE_BYTES,
  archiveClassTargetSchema,
  archiveMutationSchema,
  archiveUploadInputSchema,
} from "@/modules/archive";
import type { ArchiveKind, ArchiveUploadService } from "@/modules/archive";
import { revalidateArchiveViews } from "@/app/actions/archive-revalidation";
import { rejectCrossOriginMutation } from "@/server/identity";
import type { AdministratorAuthorization } from "@/server/identity";

type RouteContext = { params: Promise<{ classId: string }> };

type ArchiveUploadHandlerDependencies = {
  authorize: () => Promise<AdministratorAuthorization>;
  service: Pick<ArchiveUploadService, "upload">;
  revalidatePath?: (path: string) => void;
};

type BoundedBodyResult = { ok: true; body: Uint8Array } | { ok: false; response: Response };

type ParsedUploadForm =
  | { ok: true; data: { kind: ArchiveKind; requestId: string; file: File } }
  | { ok: false; response: Response };

const maximumMultipartOverheadBytes = 65_536;
const maximumUploadRequestBytes = MAX_ARCHIVE_BYTES + maximumMultipartOverheadBytes;
const allowedUploadFields = new Set(["kind", "requestId", "file"]);

const statusByErrorCode = new Map<string, number>([
  ["VALIDATION_ERROR", 400],
  ["NOT_FOUND", 404],
  ["REQUEST_ID_CONFLICT", 409],
  ["FILE_TOO_LARGE", 413],
  ["UNSUPPORTED_FILE_TYPE", 415],
  ["INVALID_TRANSITION", 422],
  ["STORAGE_UNAVAILABLE", 503],
  ["DEPENDENCY_UNAVAILABLE", 503],
]);

function jsonError(code: string, message: string, status: number): Response {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function statusForUploadError(code: string): number {
  return statusByErrorCode.get(code) ?? 500;
}

async function readStreamWithinLimit(body: ReadableStream<Uint8Array>): Promise<BoundedBodyResult> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let byteLength = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      byteLength += value.byteLength;

      if (byteLength > maximumUploadRequestBytes) {
        await reader.cancel();

        return {
          ok: false,
          response: jsonError("FILE_TOO_LARGE", "Ukuran berkas melebihi batas maksimal 5 MB.", 413),
        };
      }

      chunks.push(value);
    }

    const bytes = new Uint8Array(byteLength);
    let offset = 0;

    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }

    return { ok: true, body: bytes };
  } catch {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Formulir arsip tidak sah.", 400),
    };
  } finally {
    reader.releaseLock();
  }
}

async function readBoundedFormData(
  request: Request,
): Promise<{ ok: true; formData: FormData } | { ok: false; response: Response }> {
  const contentLengthHeader = request.headers.get("content-length");
  const contentLength = contentLengthHeader ? Number(contentLengthHeader) : Number.NaN;

  if (Number.isFinite(contentLength) && contentLength > maximumUploadRequestBytes) {
    return {
      ok: false,
      response: jsonError("FILE_TOO_LARGE", "Ukuran berkas melebihi batas maksimal 5 MB.", 413),
    };
  }

  if (!request.body) {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Jenis, ID permintaan, dan berkas wajib diisi.", 400),
    };
  }

  const contentType = request.headers.get("content-type");

  if (!contentType) {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Formulir arsip tidak sah.", 400),
    };
  }

  const streamResult = await readStreamWithinLimit(request.body);

  if (!streamResult.ok) return streamResult;

  try {
    const bodyBuffer = new Uint8Array(streamResult.body).buffer;

    const formData = await new Response(bodyBuffer, {
      headers: { "Content-Type": contentType },
    }).formData();

    return { ok: true, formData };
  } catch {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Formulir arsip tidak sah.", 400),
    };
  }
}

async function parseUploadForm(request: Request, classId: string): Promise<ParsedUploadForm> {
  const formDataResult = await readBoundedFormData(request);

  if (!formDataResult.ok) return formDataResult;

  const { formData } = formDataResult;
  const hasUnexpectedFields = [...formData.keys()].some((key) => !allowedUploadFields.has(key));

  if (hasUnexpectedFields) {
    return {
      ok: false,
      response: jsonError(
        "VALIDATION_ERROR",
        "Formulir arsip memuat kolom yang tidak dikenal.",
        400,
      ),
    };
  }

  const kinds = formData.getAll("kind");
  const requestIds = formData.getAll("requestId");
  const files = formData.getAll("file");
  const file = files[0];

  if (
    kinds.length !== 1 ||
    requestIds.length !== 1 ||
    files.length !== 1 ||
    !(file instanceof File)
  ) {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Jenis, ID permintaan, dan berkas wajib diisi.", 400),
    };
  }

  const parsedFields = archiveUploadInputSchema.safeParse({
    classId,
    kind: kinds[0],
    requestId: requestIds[0],
  });

  if (!parsedFields.success) {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Jenis dokumen atau ID permintaan tidak sah.", 400),
    };
  }

  return {
    ok: true,
    data: {
      kind: parsedFields.data.kind,
      requestId: parsedFields.data.requestId,
      file,
    },
  };
}

export function createArchiveUploadPostHandler({
  authorize,
  service,
  revalidatePath,
}: ArchiveUploadHandlerDependencies) {
  return async function handlePost(request: Request, context: RouteContext): Promise<Response> {
    const originRejection = rejectCrossOriginMutation(request);

    if (originRejection) return originRejection;

    const authorization = await authorize();

    if (!authorization.ok) return authorization.response;

    const rawParams = await context.params;
    const parsedTarget = archiveClassTargetSchema.safeParse(rawParams);

    if (!parsedTarget.success) {
      return jsonError("VALIDATION_ERROR", "Identitas kelas tidak sah.", 400);
    }

    const parsedForm = await parseUploadForm(request, parsedTarget.data.classId);

    if (!parsedForm.ok) return parsedForm.response;

    const result = await service.upload(authorization.administrator, {
      classId: parsedTarget.data.classId,
      ...parsedForm.data,
    });

    if (!result.ok) {
      return Response.json(
        { error: result.error },
        {
          status: statusForUploadError(result.error.code),
          headers: { "Cache-Control": "no-store" },
        },
      );
    }

    const data = archiveMutationSchema.parse(result.data);

    if (data.status === "failed") {
      return jsonError(data.code, data.message, statusForUploadError(data.code));
    }

    if (data.status === "completed" && revalidatePath) {
      revalidateArchiveViews(revalidatePath, parsedTarget.data.classId);
    }

    const status = data.status === "completed" ? 201 : 202;

    return Response.json({ data }, { status, headers: { "Cache-Control": "no-store" } });
  };
}
