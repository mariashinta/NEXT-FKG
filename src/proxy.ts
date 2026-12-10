import { runWithApplicationWorkPermit } from "@/server/system/work-gate";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { handleAuthProxy } from "./proxy-handler";

export async function proxy(request: NextRequest): Promise<NextResponse> {
  return runWithApplicationWorkPermit(
    () => handleAuthProxy(request),
    () => NextResponse.next({ request, headers: { "Cache-Control": "private, no-store" } }),
  );
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/master-data/:path*",
    "/kelas/:path*",
    "/operasional/:path*",
    "/arsip/:path*",
    "/api/:path*",
  ],
};
