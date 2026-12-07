import { archiveHistoryService } from "@/server/archive";
import { authorizeAdministrator } from "@/server/identity";
import { createArchivePreviewGetHandler } from "./preview-handler";

type RouteContext = { params: Promise<{ classId: string; archiveId: string }> };

const handleRouteGet = createArchivePreviewGetHandler({
  authorize: authorizeAdministrator,
  service: archiveHistoryService,
});

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return handleRouteGet(request, context);
}
