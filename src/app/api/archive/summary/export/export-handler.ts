import type { ArchiveScope, ArchiveSummaryService } from "@/modules/archive";
import { toArrayBuffer } from "@/modules/shared";
import type { ApiError } from "@/modules/shared";
import type { AdministratorAuthorization } from "@/server/identity";

type ArchiveSummaryExportHandlerDependencies = {
  authorize: () => Promise<AdministratorAuthorization>;
  service: Pick<ArchiveSummaryService, "exportArchiveSummary">;
};

type ParsedScopeQuery = { ok: true; scope: ArchiveScope } | { ok: false; response: Response };

const statusByErrorCode = new Map<string, number>([
  ["VALIDATION_ERROR", 400],
  ["UNAUTHENTICATED", 401],
  ["FORBIDDEN", 403],
  ["DEPENDENCY_UNAVAILABLE", 503],
]);

function jsonErrorResponse(error: ApiError, status: number): Response {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

function parseScopeQuery(request: Request): ParsedScopeQuery {
  const query = new URL(request.url).searchParams;
  const semesterValues = query.getAll("semesterId");
  const programValues = query.getAll("programId");

  if (semesterValues.length > 1 || programValues.length > 1) {
    return {
      ok: false,
      response: jsonErrorResponse(
        { code: "VALIDATION_ERROR", message: "Cakupan filter arsip tidak sah." },
        400,
      ),
    };
  }

  const scope: ArchiveScope = {};

  if (semesterValues[0] !== undefined) {
    scope.semesterId = semesterValues[0];
  }

  if (programValues[0] !== undefined) {
    scope.programId = programValues[0];
  }

  return { ok: true, scope };
}

export function createArchiveSummaryExportGetHandler({
  authorize,
  service,
}: ArchiveSummaryExportHandlerDependencies) {
  return async function handleGet(request: Request): Promise<Response> {
    const authorization = await authorize();

    if (!authorization.ok) return authorization.response;

    const parsedScope = parseScopeQuery(request);

    if (!parsedScope.ok) return parsedScope.response;

    const result = await service.exportArchiveSummary(
      authorization.administrator,
      parsedScope.scope,
    );

    if (!result.ok) {
      return jsonErrorResponse(result.error, statusByErrorCode.get(result.error.code) ?? 500);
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
  };
}
