import { createMasterDataService } from "@/modules/master-data";
import type { MasterDataService } from "@/modules/master-data";
import { MemoryMasterDataRepository } from "@/modules/master-data/memory-repository";
import { toArrayBuffer } from "@/modules/shared";
import { authorizeAdministrator } from "@/server/identity";
import type { AdministratorAuthorization } from "@/server/identity";

type RouteContext = { params: Promise<{ kind: string }> };

type ImportTemplateHandlerDependencies = {
  authorize: () => Promise<AdministratorAuthorization>;
  service: Pick<MasterDataService, "getImportTemplate">;
};

function jsonError(code: string, message: string, status: number): Response {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export function createImportTemplateGetHandler({
  authorize,
  service,
}: ImportTemplateHandlerDependencies) {
  return async function handleGet(request: Request, context: RouteContext): Promise<Response> {
    const authorization = await authorize();

    if (!authorization.ok) return authorization.response;

    const { kind } = await context.params;

    if (kind !== "student" && kind !== "lecturer") {
      return jsonError("VALIDATION_ERROR", "Jenis templat tidak sah.", 400);
    }

    const formats = new URL(request.url).searchParams.getAll("format");
    const format = formats.length === 1 ? formats[0] : null;

    if (format !== "csv" && format !== "xlsx") {
      return jsonError("VALIDATION_ERROR", "Format templat tidak sah.", 400);
    }

    const result = await service.getImportTemplate(authorization.administrator, kind, format);

    if (!result.ok) {
      return jsonError(result.error.code, result.error.message, 503);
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

export const GET = createImportTemplateGetHandler({
  authorize: authorizeAdministrator,
  service: createMasterDataService(new MemoryMasterDataRepository()),
});
