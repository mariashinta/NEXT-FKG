import {
  createOperationalDocumentsService,
  MemoryOperationalDocumentsRepository,
} from "@/modules/operational-documents";
import { classesDataService } from "@/server/classes";
import { isScaffoldEnvironment } from "@/server/config";
import { authorizeAdministrator } from "@/server/identity";
import { createClassDocumentRouteGetHandler } from "./download-handler";

const repository = new MemoryOperationalDocumentsRepository();
const service = createOperationalDocumentsService({ repository, classSnapshots: repository });

const dhkService = createOperationalDocumentsService({
  repository,
  classSnapshots: classesDataService,
});

const handleRouteGet = createClassDocumentRouteGetHandler({
  isScaffoldEnvironment,
  authorize: authorizeAdministrator,
  service,
  dhkService,
});

type RouteContext = { params: Promise<{ classId: string; kind: string }> };

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return handleRouteGet(request, context);
}
