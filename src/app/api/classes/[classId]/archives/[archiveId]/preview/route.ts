import { createArchiveService, MemoryArchiveRepository } from "@/modules/archive";
import { isScaffoldEnvironment } from "@/server/config";
import { authorizeAdministrator } from "@/server/identity";

const service = createArchiveService(new MemoryArchiveRepository());
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type RouteContext = { params: Promise<{ classId: string; archiveId: string }> };

export async function GET(_request: Request, context: RouteContext): Promise<Response> {
  if (!isScaffoldEnvironment()) {
    return new Response(null, { status: 404 });
  }

  const authorization = await authorizeAdministrator();

  if (!authorization.ok) return authorization.response;

  const { classId, archiveId } = await context.params;

  if (!uuidPattern.test(classId) || !uuidPattern.test(archiveId)) {
    return Response.json(
      { error: { code: "VALIDATION_ERROR", message: "Identitas arsip tidak sah." } },
      { status: 400 },
    );
  }

  const result = await service.openPreview(authorization.administrator, classId, archiveId);

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 503 });
  }

  return new Response(result.data.stream, {
    status: 200,
    headers: {
      "Content-Type": result.data.contentType,
      "Content-Length": String(result.data.size),
      "Content-Disposition": `inline; filename="${result.data.fileName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
