import type { NextRequest, NextResponse } from "next/server";
import { handleAuthProxy } from "./proxy-handler";

export async function proxy(request: NextRequest): Promise<NextResponse> {
  return handleAuthProxy(request);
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
