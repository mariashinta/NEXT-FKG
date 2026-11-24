import { createMasterDataService, MemoryMasterDataRepository } from "@/modules/master-data";
import type { MasterDataService } from "@/modules/master-data";
import { toArrayBuffer } from "@/modules/shared";
import { authorizeAdministrator } from "@/server/identity";
import type { AdministratorAuthorization } from "@/server/identity";

type RouteContext = { params: Promise<{ kind: string }> };

type ImportTemplateHandlerDependencies = {
  authorize: () => Promise<AdministratorAuthorization>;
  service: Pick<MasterDataService, "getImportTemplate">;
};

export function createImportTemplateGetHandler({
  authorize,
  service,
}: ImportTemplateHandlerDependencies) {
  return async function handleGet(request: Request, context: RouteContext): Promise<Response> {
    const authorization = await authorize();

    if (!authorization.ok) return authorization.response;

    const { kind } = await context.params;

    if (kind !== "student" && kind !== "lecturer") {
      return Response.json(
        { error: { code: "VALIDATION_ERROR", message: "Jenis templat tidak sah." } },
        { status: 400 },
      );
    }

    const format = new URL(request.url).searchParams.get("format");

    if (format !== "csv" && format !== "xlsx") {
      return Response.json(
        { error: { code: "VALIDATION_ERROR", message: "Format templat tidak sah." } },
        { status: 400 },
      );
    }

    const result = await service.getImportTemplate(authorization.administrator, kind, format);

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
  };
}

export const GET = createImportTemplateGetHandler({
  authorize: authorizeAdministrator,
  service: createMasterDataService(new MemoryMasterDataRepository()),
});
