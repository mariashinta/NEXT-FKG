import { MAX_ARCHIVE_BYTES } from "@/modules/archive";
import { attendanceClassTargetSchema } from "@/modules/attendance";
import type { AttendanceService } from "@/modules/attendance";
import { rejectCrossOriginMutation } from "@/server/identity";
import type { AdministratorAuthorization } from "@/server/identity";

type RouteContext = { params: Promise<{ classId: string }> };

type AttendanceScanHandlerDependencies = {
  authorize: () => Promise<AdministratorAuthorization>;
  service: Pick<AttendanceService, "listScans" | "uploadScan">;
  revalidatePath?: (path: string) => void;
};

const maximumMultipartOverheadBytes = 65_536;
const maximumUploadRequestBytes = 5_242_880 + maximumMultipartOverheadBytes;

const statusByErrorCode = new Map<string, number>([
  ["VALIDATION_ERROR", 400],
  ["NOT_FOUND", 404],
  ["STORAGE_UNAVAILABLE", 503],
  ["DEPENDENCY_UNAVAILABLE", 503],
]);

function jsonError(code: string, message: string, status: number): Response {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function statusForError(code: string): number {
  return statusByErrorCode.get(code) ?? 500;
}

async function readBoundedBody(
  request: Request,
): Promise<{ ok: true; body: Uint8Array } | { ok: false; response: Response }> {
  const contentLengthHeader = request.headers.get("content-length");
  const contentLength = contentLengthHeader ? Number(contentLengthHeader) : Number.NaN;

  if (Number.isFinite(contentLength) && contentLength > maximumUploadRequestBytes) {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Ukuran berkas melebihi batas maksimal 5 MB.", 413),
    };
  }

  if (!request.body) {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Berkas scan wajib dipilih.", 400),
    };
  }

  const reader = request.body.getReader();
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
          response: jsonError(
            "VALIDATION_ERROR",
            "Ukuran berkas melebihi batas maksimal 5 MB.",
            413,
          ),
        };
      }

      chunks.push(value);
    }
  } catch {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Formulir scan tidak sah.", 400),
    };
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(byteLength);
  let offset = 0;

  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return { ok: true, body };
}

async function readUploadFile(
  request: Request,
): Promise<{ ok: true; file: File } | { ok: false; response: Response }> {
  const bounded = await readBoundedBody(request);

  if (!bounded.ok) return bounded;

  const contentType = request.headers.get("content-type");

  if (!contentType) {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Formulir scan tidak sah.", 400),
    };
  }

  let formData: FormData;

  try {
    const bodyBuffer = new Uint8Array(bounded.body).buffer;

    formData = await new Response(bodyBuffer, {
      headers: { "Content-Type": contentType },
    }).formData();
  } catch {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Formulir scan tidak sah.", 400),
    };
  }

  const keys = [...formData.keys()];

  if (keys.length !== 1 || keys[0] !== "file") {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Berkas scan wajib dipilih.", 400),
    };
  }

  const files = formData.getAll("file");
  const file = files[0];

  if (files.length !== 1 || !(file instanceof File)) {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Berkas scan wajib dipilih.", 400),
    };
  }

  if (file.size > MAX_ARCHIVE_BYTES) {
    return {
      ok: false,
      response: jsonError("VALIDATION_ERROR", "Ukuran berkas melebihi batas maksimal 5 MB.", 413),
    };
  }

  return { ok: true, file };
}

export function createAttendanceScanHandlers({
  authorize,
  service,
  revalidatePath,
}: AttendanceScanHandlerDependencies) {
  async function listScans(_request: Request, context: RouteContext): Promise<Response> {
    const authorization = await authorize();

    if (!authorization.ok) return authorization.response;

    const parsed = attendanceClassTargetSchema.safeParse(await context.params);

    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "Identitas kelas tidak sah.", 400);
    }

    const result = await service.listScans(authorization.administrator, parsed.data.classId);

    if (!result.ok) {
      return jsonError(result.error.code, result.error.message, statusForError(result.error.code));
    }

    return Response.json({ data: result.data }, { headers: { "Cache-Control": "no-store" } });
  }

  async function uploadScan(request: Request, context: RouteContext): Promise<Response> {
    const originRejection = rejectCrossOriginMutation(request);

    if (originRejection) return originRejection;

    const authorization = await authorize();

    if (!authorization.ok) return authorization.response;

    const parsed = attendanceClassTargetSchema.safeParse(await context.params);

    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "Identitas kelas tidak sah.", 400);
    }

    const fileResult = await readUploadFile(request);

    if (!fileResult.ok) return fileResult.response;

    const result = await service.uploadScan(
      authorization.administrator,
      parsed.data.classId,
      fileResult.file,
    );

    if (!result.ok) {
      return jsonError(result.error.code, result.error.message, statusForError(result.error.code));
    }

    revalidatePath?.(`/kelas/${parsed.data.classId}/dosen`);

    return Response.json(
      { data: result.data },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  }

  return { listScans, uploadScan };
}
