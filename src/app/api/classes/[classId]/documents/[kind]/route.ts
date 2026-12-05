import {
  createOperationalDocumentsService,
  MemoryOperationalDocumentsRepository,
} from "@/modules/operational-documents";
import { isScaffoldEnvironment } from "@/server/config";
import { authorizeAdministrator } from "@/server/identity";
import { createDocumentDownloadGetHandler } from "./download-handler";

const repository = new MemoryOperationalDocumentsRepository();
const service = createOperationalDocumentsService({ repository, classSnapshots: repository });

const handleGet = createDocumentDownloadGetHandler({
  authorize: authorizeAdministrator,
  service,
});

type RouteContext = { params: Promise<{ classId: string; kind: string }> };

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  if (!isScaffoldEnvironment()) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  return handleGet(request, context);
}
