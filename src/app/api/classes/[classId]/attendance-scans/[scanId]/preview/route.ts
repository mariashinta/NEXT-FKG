import { attendanceDataService } from "@/server/attendance";
import { authorizeAdministrator } from "@/server/identity";
import { withRouteHandlerWorkPermit } from "@/server/system/work-gate";
import { createAttendancePreviewGetHandler } from "./attendance-preview-handler";

type RouteContext = { params: Promise<{ classId: string; scanId: string }> };

const handleGet = createAttendancePreviewGetHandler({
  authorize: authorizeAdministrator,
  service: attendanceDataService,
});

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return withRouteHandlerWorkPermit(() => handleGet(request, context));
}
