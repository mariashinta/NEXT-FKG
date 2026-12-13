import {
  archiveStatusFilterSchema,
  type ArchiveScope,
  type ArchiveSummaryService,
  type ArchiveViewFilters,
} from "@/modules/archive";
import { toArrayBuffer } from "@/modules/shared";
import type { ApiError } from "@/modules/shared";
import type { AdministratorAuthorization } from "@/server/identity";

type ArchiveSummaryExportHandlerDependencies = {
  authorize: () => Promise<AdministratorAuthorization>;
  service: Pick<ArchiveSummaryService, "exportArchiveSummary">;
};

type ParsedScopeQuery =
  | { ok: true; scope: ArchiveScope; view: ArchiveViewFilters }
  | { ok: false; response: Response };

const statusByErrorCode = new Map<string, number>([
  ["VALIDATION_ERROR", 400],
  ["UNAUTHENTICATED", 401],
  ["FORBIDDEN", 403],
  ["DEPENDENCY_UNAVAILABLE", 503],
]);

function jsonErrorResponse(error: ApiError, status: number): Response {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

function readOptionalValue(query: URLSearchParams, name: string): string[] {
  return query.getAll(name).filter((value) => value.length > 0);
}

function parseScopeQuery(request: Request): ParsedScopeQuery {
  const query = new URL(request.url).searchParams;
  const semesterValues = query.getAll("semesterId");
  const programValues = query.getAll("programId");
  const searchValues = readOptionalValue(query, "search");
  const statusValues = readOptionalValue(query, "status");

  if (
    semesterValues.length > 1 ||
    programValues.length > 1 ||
    searchValues.length > 1 ||
    statusValues.length > 1
  ) {
    return {
      ok: false,
      response: jsonErrorResponse(
        { code: "VALIDATION_ERROR", message: "Cakupan filter arsip tidak sah." },
        400,
      ),
    };
  }

  const scope: ArchiveScope = {};
  const view: ArchiveViewFilters = {};

  if (semesterValues[0] !== undefined) {
    scope.semesterId = semesterValues[0];
  }

  if (programValues[0] !== undefined) {
    scope.programId = programValues[0];
  }

  if (searchValues[0] !== undefined) {
    view.search = searchValues[0];
  }

  if (statusValues[0] !== undefined) {
    const parsedStatus = archiveStatusFilterSchema.safeParse(statusValues[0]);

    if (!parsedStatus.success) {
      return {
        ok: false,
        response: jsonErrorResponse(
          { code: "VALIDATION_ERROR", message: "Cakupan filter arsip tidak sah." },
          400,
        ),
      };
    }

    view.status = parsedStatus.data;
  }

  return { ok: true, scope, view };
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
      parsedScope.view,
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
