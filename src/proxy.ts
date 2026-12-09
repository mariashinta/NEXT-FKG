import { createSupabaseAuthClient } from "@/server/supabase-auth-client";
import { readEnvironment } from "@/server/config";
import { runWithApplicationWorkPermit } from "@/server/system/work-gate";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function proxy(request: NextRequest): Promise<NextResponse> {
  return runWithApplicationWorkPermit(
    () => refreshSession(request),
    () => NextResponse.next({ request, headers: { "Cache-Control": "private, no-store" } }),
  );
}

async function refreshSession(request: NextRequest): Promise<NextResponse> {
  const environment = readEnvironment();
  let response = NextResponse.next({ request });

  if (!environment.SUPABASE_URL || !environment.SUPABASE_PUBLISHABLE_KEY) {
    return response;
  }

  const client = createSupabaseAuthClient({
    supabaseUrl: environment.SUPABASE_URL,
    publishableKey: environment.SUPABASE_PUBLISHABLE_KEY,
    secureCookies: environment.APP_ENV === "production",
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));

        response = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
        Object.entries(headers).forEach(([name, value]) => {
          response.headers.set(name, value);
        });
      },
    },
  });

  try {
    await client.auth.getUser();
  } catch {
    // Private entry points make their own authorization decision.
  }

  response.headers.set("Cache-Control", "private, no-store");

  return response;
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
