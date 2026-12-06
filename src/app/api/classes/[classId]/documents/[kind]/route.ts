import {
  createOperationalDocumentsService,
  MemoryOperationalDocumentsRepository,
} from "@/modules/operational-documents";
import { isScaffoldEnvironment } from "@/server/config";
import { authorizeAdministrator } from "@/server/identity";
import { operationalDocumentsService } from "@/server/operational-documents";
import { createClassDocumentRouteGetHandler } from "./download-handler";

const repository = new MemoryOperationalDocumentsRepository();
const service = createOperationalDocumentsService({ repository, classSnapshots: repository });

const handleRouteGet = createClassDocumentRouteGetHandler({
  isScaffoldEnvironment,
  authorize: authorizeAdministrator,
  service,
  liveService: operationalDocumentsService,
});

type RouteContext = { params: Promise<{ classId: string; kind: string }> };

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return handleRouteGet(request, context);
}
