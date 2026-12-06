import { downloadFormatSchema, documentRequestSchema } from "@/modules/operational-documents";
import type { DocumentRequest, OperationalDocumentsService } from "@/modules/operational-documents";
import { toArrayBuffer } from "@/modules/shared";
import type { AdministratorAuthorization } from "@/server/identity";

type RouteContext = { params: Promise<{ classId: string; kind: string }> };

type DocumentDownloadHandlerDependencies = {
  authorize: () => Promise<AdministratorAuthorization>;
  service: Pick<OperationalDocumentsService, "renderDownload">;
};

function jsonError(code: string, message: string, status: number): Response {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function errorStatus(code: string): number {
  if (code === "VALIDATION_ERROR") return 400;

  if (code === "NOT_FOUND") return 404;

  if (code === "EMPTY_ROSTER" || code === "NO_SAVED_GRADES") return 422;

  if (code === "DEPENDENCY_UNAVAILABLE") return 503;

  return 500;
}

function disposition(fileName: string): string {
  const fallback = fileName.replace(/[^A-Za-z0-9._-]/g, "_");

  const encoded = encodeURIComponent(fileName).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

function parseRequest(
  classId: string,
  kind: string,
  query: URLSearchParams,
): DocumentRequest | null {
  if (kind !== "dhk" && kind !== "dhun" && kind !== "filled-grade-form") return null;

  const request =
    kind === "dhun" ? { classId, kind, examType: query.get("examType") } : { classId, kind };

  const parsed = documentRequestSchema.safeParse(request);

  if (!parsed.success) return null;

  if (kind === "dhun" && query.getAll("examType").length !== 1) return null;

  if (kind !== "dhun" && query.has("examType")) return null;

  return parsed.data;
}

export function createDocumentDownloadGetHandler({
  authorize,
  service,
}: DocumentDownloadHandlerDependencies) {
  return async function handleGet(request: Request, context: RouteContext): Promise<Response> {
    const authorization = await authorize();

    if (!authorization.ok) return authorization.response;

    const { classId, kind } = await context.params;
    const query = new URL(request.url).searchParams;
    const formats = query.getAll("format");
    const parsedFormat = formats.length === 1 ? downloadFormatSchema.safeParse(formats[0]) : null;

    if (!parsedFormat?.success) {
      return jsonError("VALIDATION_ERROR", "Format unduhan tidak sah.", 400);
    }

    const parsedRequest = parseRequest(classId, kind, query);

    if (!parsedRequest) {
      return jsonError(
        "VALIDATION_ERROR",
        "Periksa kembali jenis dokumen dan identitas kelas.",
        400,
      );
    }

    const result = await service.renderDownload(
      authorization.administrator,
      parsedRequest,
      parsedFormat.data,
    );

    if (!result.ok) {
      return jsonError(result.error.code, result.error.message, errorStatus(result.error.code));
    }

    return new Response(toArrayBuffer(result.data.bytes), {
      status: 200,
      headers: {
        "Content-Type": result.data.contentType,
        "Content-Disposition": disposition(result.data.fileName),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  };
}

type ClassDocumentRouteDependencies = {
  isScaffoldEnvironment: () => boolean;
  authorize: () => Promise<AdministratorAuthorization>;
  service: Pick<OperationalDocumentsService, "renderDownload">;
  liveService: Pick<OperationalDocumentsService, "renderDownload">;
};

export function createClassDocumentRouteGetHandler({
  isScaffoldEnvironment,
  authorize,
  service,
  liveService,
}: ClassDocumentRouteDependencies) {
  const handleScaffoldDownload = createDocumentDownloadGetHandler({ authorize, service });

  const handleLiveDownload = createDocumentDownloadGetHandler({
    authorize,
    service: liveService,
  });

  return async function handleRouteGet(request: Request, context: RouteContext): Promise<Response> {
    const { kind } = await context.params;

    if (kind === "dhk" || kind === "dhun") {
      return handleLiveDownload(request, context);
    }

    if (!isScaffoldEnvironment()) {
      if (kind === "filled-grade-form") return handleLiveDownload(request, context);

      return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    }

    return handleScaffoldDownload(request, context);
  };
}
