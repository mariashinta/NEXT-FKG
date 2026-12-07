import { archivePreviewTargetSchema } from "@/modules/archive";
import type { ArchiveHistoryService } from "@/modules/archive";
import type { AdministratorAuthorization } from "@/server/identity";

type RouteContext = { params: Promise<{ classId: string; archiveId: string }> };

type ArchivePreviewHandlerDependencies = {
  authorize: () => Promise<AdministratorAuthorization>;
  service: Pick<ArchiveHistoryService, "openPreview">;
};

function jsonError(code: string, message: string, status: number): Response {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function statusForPreviewError(code: string): number {
  if (code === "VALIDATION_ERROR") return 400;

  if (code === "NOT_FOUND") return 404;

  if (code === "ARCHIVE_DELETE_PENDING") return 409;

  if (code === "STORAGE_UNAVAILABLE" || code === "DEPENDENCY_UNAVAILABLE") return 503;

  return 500;
}

function sanitizeDisplayFileName(fileName: string): string {
  const withoutControls = [...fileName]
    .filter((character) => {
      const code = character.charCodeAt(0);

      return code >= 0x20 && code !== 0x7f;
    })
    .join("");

  const baseName = withoutControls.split(/[/\\]/).pop() ?? "";

  return baseName.trim() || "archive";
}

function inlineDisposition(fileName: string): string {
  const safeName = sanitizeDisplayFileName(fileName);
  const fallback = safeName.replace(/[^A-Za-z0-9._-]/g, "_").replace(/^\.+/, "") || "archive";

  const encoded = encodeURIComponent(safeName).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  if (encoded === fallback) {
    return `inline; filename="${fallback}"`;
  }

  return `inline; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

export function createArchivePreviewGetHandler({
  authorize,
  service,
}: ArchivePreviewHandlerDependencies) {
  return async function handleGet(_request: Request, context: RouteContext): Promise<Response> {
    const authorization = await authorize();

    if (!authorization.ok) return authorization.response;

    const rawParams = await context.params;
    const parsed = archivePreviewTargetSchema.safeParse(rawParams);

    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "Identitas arsip tidak sah.", 400);
    }

    const result = await service.openPreview(
      authorization.administrator,
      parsed.data.classId,
      parsed.data.archiveId,
    );

    if (!result.ok) {
      return jsonError(
        result.error.code,
        result.error.message,
        statusForPreviewError(result.error.code),
      );
    }

    return new Response(result.data.stream, {
      status: 200,
      headers: {
        "Content-Type": result.data.contentType,
        "Content-Length": String(result.data.size),
        "Content-Disposition": inlineDisposition(result.data.fileName),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  };
}
