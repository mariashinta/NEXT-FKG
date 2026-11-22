import {
  createOperationalDocumentsService,
  MemoryOperationalDocumentsRepository,
  type DocumentRequest,
} from "@/modules/operational-documents";
import { isScaffoldEnvironment } from "@/server/config";
import { toArrayBuffer } from "@/modules/shared";
import { authorizeAdministrator } from "@/server/identity";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const service = createOperationalDocumentsService(new MemoryOperationalDocumentsRepository());

type RouteContext = { params: Promise<{ classId: string; kind: string }> };

type DocumentRequestResult =
  | { ok: true; request: DocumentRequest }
  | { ok: false; message: string };

function validationError(message: string): Response {
  return Response.json({ error: { code: "VALIDATION_ERROR", message } }, { status: 400 });
}

function parseDocumentRequest(
  classId: string,
  kind: string,
  query: URLSearchParams,
): DocumentRequestResult {
  if (kind === "dhk" || kind === "filled-grade-form") {
    return { ok: true, request: { classId, kind } };
  }

  if (kind !== "dhun") {
    return { ok: false, message: "Jenis dokumen tidak sah." };
  }

  const examType = query.get("examType");

  if (examType !== "uas" && examType !== "uts") {
    return { ok: false, message: "Jenis ujian DHUN tidak sah." };
  }

  return { ok: true, request: { classId, kind, examType } };
}

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  if (!isScaffoldEnvironment()) {
    return new Response(null, { status: 404 });
  }

  const authorization = await authorizeAdministrator();

  if (!authorization.ok) return authorization.response;

  const { classId, kind } = await context.params;

  if (!uuidPattern.test(classId)) {
    return validationError("Identitas kelas tidak sah.");
  }

  const query = new URL(request.url).searchParams;
  const format = query.get("format");

  if (format !== "pdf" && format !== "xlsx") {
    return validationError("Format unduhan tidak sah.");
  }

  const parsedRequest = parseDocumentRequest(classId, kind, query);

  if (!parsedRequest.ok) {
    return validationError(parsedRequest.message);
  }

  const result = await service.renderDownload(
    authorization.administrator,
    parsedRequest.request,
    format,
  );

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 503 });
  }

  return new Response(toArrayBuffer(result.data.bytes), {
    status: 200,
    headers: {
      "Content-Type": result.data.contentType,
      "Content-Disposition": `attachment; filename="${result.data.fileName}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
