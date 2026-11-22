import {
  archiveMutationSchema,
  createArchiveService,
  MemoryArchiveRepository,
} from "@/modules/archive";
import { isScaffoldEnvironment } from "@/server/config";
import { authorizeAdministrator, rejectCrossOriginMutation } from "@/server/identity";
import type { Administrator } from "@/modules/identity";
import { z } from "zod";

const service = createArchiveService(new MemoryArchiveRepository());
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const allowedTypes = new Map<string, string[]>([
  ["application/pdf", [".pdf"]],
  ["image/jpeg", [".jpg", ".jpeg"]],
  ["image/png", [".png"]],
]);

const maxFileSize = 5_242_880;

type RouteContext = { params: Promise<{ classId: string }> };

const uploadFormSchema = z.object({
  kind: z.enum(["dhk", "dhun"]),
  requestId: z.string().uuid(),
  file: z.instanceof(File).refine((file) => file.size > 0),
});

type UploadForm = z.infer<typeof uploadFormSchema>;

type UploadFormResult = { ok: true; data: UploadForm } | { ok: false; response: Response };

function errorResponse(code: string, message: string, status: number): Response {
  return Response.json({ error: { code, message } }, { status });
}

async function parseUploadForm(request: Request): Promise<UploadFormResult> {
  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return {
      ok: false,
      response: errorResponse("VALIDATION_ERROR", "Formulir arsip tidak sah.", 400),
    };
  }

  const parsed = uploadFormSchema.safeParse({
    kind: formData.get("kind"),
    requestId: formData.get("requestId"),
    file: formData.get("file"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      response: errorResponse(
        "VALIDATION_ERROR",
        "Jenis, ID permintaan, dan berkas wajib diisi.",
        400,
      ),
    };
  }

  return { ok: true, data: parsed.data };
}

async function hasValidSignature(file: File): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());

  if (file.type === "application/pdf") {
    return new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-";
  }

  if (file.type === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
}

async function uploadAuthorized(
  request: Request,
  context: RouteContext,
  administrator: Administrator,
): Promise<Response> {
  const { classId } = await context.params;

  if (!uuidPattern.test(classId)) {
    return errorResponse("VALIDATION_ERROR", "Identitas kelas tidak sah.", 400);
  }

  const parsedForm = await parseUploadForm(request);

  if (!parsedForm.ok) {
    return parsedForm.response;
  }

  const { kind, requestId, file } = parsedForm.data;

  if (file.size > maxFileSize) {
    return errorResponse("FILE_TOO_LARGE", "Ukuran berkas melebihi 5 MB.", 413);
  }

  const acceptedExtensions = allowedTypes.get(file.type);

  if (!acceptedExtensions?.some((extension) => file.name.toLowerCase().endsWith(extension))) {
    return errorResponse("UNSUPPORTED_FILE_TYPE", "Gunakan berkas PDF, JPG, JPEG, atau PNG.", 415);
  }

  if (!(await hasValidSignature(file))) {
    return errorResponse("UNSUPPORTED_FILE_TYPE", "Isi berkas tidak sesuai dengan formatnya.", 415);
  }

  const result = await service.upload(administrator, { classId, kind, requestId, file });

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 503 });
  }

  const data = archiveMutationSchema.parse(result.data);
  const status = data.status === "completed" ? 201 : 202;

  return Response.json({ data }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  if (!isScaffoldEnvironment()) {
    return new Response(null, { status: 404 });
  }

  const originRejection = rejectCrossOriginMutation(request);

  if (originRejection) return originRejection;

  const authorization = await authorizeAdministrator();

  if (!authorization.ok) return authorization.response;

  return uploadAuthorized(request, context, authorization.administrator);
}
