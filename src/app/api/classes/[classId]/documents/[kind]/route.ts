import { authorizeAdministrator } from "@/server/identity";
import { operationalDocumentsService } from "@/server/operational-documents";
import { withRouteHandlerWorkPermit } from "@/server/system/work-gate";
import { createDocumentDownloadGetHandler } from "./download-handler";

const handleRouteGet = createDocumentDownloadGetHandler({
  authorize: authorizeAdministrator,
  service: operationalDocumentsService,
});

type RouteContext = { params: Promise<{ classId: string; kind: string }> };

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return withRouteHandlerWorkPermit(() => handleRouteGet(request, context));
}
