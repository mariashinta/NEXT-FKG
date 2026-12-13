import type { MasterDataService } from "@/modules/master-data";
import { rejectCrossOriginMutation } from "@/server/identity";
import type { AdministratorAuthorization } from "@/server/identity";
import { z } from "zod";
import {
  parseImportFile,
  statusForImportError,
  validationError,
  type RouteContext,
} from "../import-handler";

type ImportPreviewHandlerDependencies = {
  authorize: () => Promise<AdministratorAuthorization>;
  service: Pick<MasterDataService, "previewMasterRows">;
};

const importKindSchema = z.enum(["student", "lecturer"]);

export function createImportPreviewHandler({
  authorize,
  service,
}: ImportPreviewHandlerDependencies) {
  return async function handlePreview(request: Request, context: RouteContext): Promise<Response> {
    const originRejection = rejectCrossOriginMutation(request);

    if (originRejection) return originRejection;

    const authorization = await authorize();

    if (!authorization.ok) return authorization.response;

    const { kind: rawKind } = await context.params;
    const kind = importKindSchema.safeParse(rawKind);

    if (!kind.success) {
      return validationError("Jenis impor tidak sah.");
    }

    const parsedFile = await parseImportFile(request);

    if (!parsedFile.ok) return parsedFile.response;

    const result = await service.previewMasterRows(
      authorization.administrator,
      kind.data,
      parsedFile.file,
    );

    if (!result.ok) {
      return Response.json(
        { error: result.error },
        {
          status: statusForImportError(result.error.code),
          headers: { "Cache-Control": "no-store" },
        },
      );
    }

    return Response.json({ data: result.data }, { headers: { "Cache-Control": "no-store" } });
  };
}
