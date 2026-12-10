import { withRouteHandlerWorkPermit } from "@/server/system/work-gate";
import { GET as handleTemplateGet } from "./template-handler";

type RouteContext = { params: Promise<{ kind: string }> };

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return withRouteHandlerWorkPermit(() => handleTemplateGet(request, context));
}
