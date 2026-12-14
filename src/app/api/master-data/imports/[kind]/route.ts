import { createMasterDataService } from "@/modules/master-data";
import { MemoryMasterDataRepository } from "@/modules/master-data/memory-repository";
import { lecturerImportService, studentImportService } from "@/server/master-data";
import { authorizeAdministrator } from "@/server/identity";
import { withRouteHandlerWorkPermit } from "@/server/system/work-gate";
import { createImportPostHandler } from "./import-handler";

type RouteContext = { params: Promise<{ kind: string }> };

const handleRoutePost = createImportPostHandler({
  authorize: authorizeAdministrator,
  service: createMasterDataService(
    new MemoryMasterDataRepository(),
    studentImportService,
    lecturerImportService,
  ),
});

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withRouteHandlerWorkPermit(() => handleRoutePost(request, context));
}
