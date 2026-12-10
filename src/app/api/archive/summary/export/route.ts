import { archiveSummaryService } from "@/server/archive";
import { authorizeAdministrator } from "@/server/identity";
import { withRouteHandlerWorkPermit } from "@/server/system/work-gate";
import { createArchiveSummaryExportGetHandler } from "./export-handler";

const handleRouteGet = createArchiveSummaryExportGetHandler({
  authorize: authorizeAdministrator,
  service: archiveSummaryService,
});

export async function GET(request: Request): Promise<Response> {
  return withRouteHandlerWorkPermit(() => handleRouteGet(request));
}
