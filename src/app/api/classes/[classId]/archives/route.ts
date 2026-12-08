import { revalidatePath } from "next/cache";
import { archiveUploadService } from "@/server/archive";
import { authorizeAdministrator } from "@/server/identity";
import { createArchiveUploadPostHandler } from "./upload-handler";

type RouteContext = { params: Promise<{ classId: string }> };

const handleRoutePost = createArchiveUploadPostHandler({
  authorize: authorizeAdministrator,
  service: archiveUploadService,
  revalidatePath,
});

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return handleRoutePost(request, context);
}
