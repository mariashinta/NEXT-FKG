import { revalidatePath } from "next/cache";
import { attendanceDataService } from "@/server/attendance";
import { authorizeAdministrator } from "@/server/identity";
import { withRouteHandlerWorkPermit } from "@/server/system/work-gate";
import { createAttendanceScanHandlers } from "./attendance-scan-handlers";

type RouteContext = { params: Promise<{ classId: string }> };

const handlers = createAttendanceScanHandlers({
  authorize: authorizeAdministrator,
  service: attendanceDataService,
  revalidatePath,
});

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return withRouteHandlerWorkPermit(() => handlers.listScans(request, context));
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withRouteHandlerWorkPermit(() => handlers.uploadScan(request, context));
}
