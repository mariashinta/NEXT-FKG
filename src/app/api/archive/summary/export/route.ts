import {
  createArchiveService,
  MemoryArchiveRepository,
  type ArchiveScope,
} from "@/modules/archive";
import { toArrayBuffer } from "@/modules/shared";
import { isScaffoldEnvironment } from "@/server/config";
import { authorizeAdministrator } from "@/server/identity";

const service = createArchiveService(new MemoryArchiveRepository());
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request): Promise<Response> {
  if (!isScaffoldEnvironment()) {
    return new Response(null, { status: 404 });
  }

  const authorization = await authorizeAdministrator();

  if (!authorization.ok) return authorization.response;

  const query = new URL(request.url).searchParams;
  const semesterId = query.get("semesterId");
  const programId = query.get("programId");

  if (
    (semesterId && !uuidPattern.test(semesterId)) ||
    (programId && !uuidPattern.test(programId))
  ) {
    return Response.json(
      { error: { code: "VALIDATION_ERROR", message: "Filter rekap arsip tidak sah." } },
      { status: 400 },
    );
  }

  const scope: ArchiveScope = {};

  if (semesterId) {
    scope.semesterId = semesterId;
  }

  if (programId) {
    scope.programId = programId;
  }

  const result = await service.exportArchiveSummary(authorization.administrator, scope);

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 503 });
  }

  return new Response(toArrayBuffer(result.data.bytes), {
    status: 200,
    headers: {
      "Content-Type": result.data.contentType,
      "Content-Disposition": `attachment; filename="${result.data.fileName}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
