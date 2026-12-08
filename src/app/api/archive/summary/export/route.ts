import { archiveSummaryService } from "@/server/archive";
import { authorizeAdministrator } from "@/server/identity";
import { createArchiveSummaryExportGetHandler } from "./export-handler";

const handleRouteGet = createArchiveSummaryExportGetHandler({
  authorize: authorizeAdministrator,
  service: archiveSummaryService,
});

export async function GET(request: Request): Promise<Response> {
  return handleRouteGet(request);
}
