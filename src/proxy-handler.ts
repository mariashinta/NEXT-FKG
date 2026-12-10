import { AuthApiError, AuthError, AuthSessionMissingError } from "@supabase/supabase-js";
import type { CookieMethodsServer } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { readEnvironment } from "@/server/config";
import { AUTH_COOKIE_NAME, createSupabaseAuthClient } from "@/server/supabase-auth-client";

type ProxyAuthUserResult = {
  data: { user: { id: string } | null };
  error: AuthError | null;
};

type ProxyAuthClient = {
  auth: {
    getUser: () => Promise<ProxyAuthUserResult>;
  };
};

type ProxyClientOptions = {
  supabaseUrl: string;
  publishableKey: string;
  secureCookies: boolean;
  cookies: Required<Pick<CookieMethodsServer, "getAll" | "setAll">>;
};

type CreateProxyAuthClient = (options: ProxyClientOptions) => ProxyAuthClient;

function isAuthCookieName(name: string): boolean {
  return name === AUTH_COOKIE_NAME || name.startsWith(`${AUTH_COOKIE_NAME}.`);
}

function isRejectedSessionLookup(user: { id: string } | null, error: AuthError | null): boolean {
  if (!error) {
    return !user;
  }

  return (
    error instanceof AuthSessionMissingError ||
    (error instanceof AuthApiError && [400, 401, 403].includes(error.status))
  );
}

/** Refresh valid sessions, strip rejected session cookies, and mark private responses no-store. */
export async function handleAuthProxy(
  request: NextRequest,
  createClient: CreateProxyAuthClient = createSupabaseAuthClient,
): Promise<NextResponse> {
  const environment = readEnvironment();
  let response = NextResponse.next({ request });

  if (!environment.SUPABASE_URL || !environment.SUPABASE_PUBLISHABLE_KEY) {
    response.headers.set("Cache-Control", "private, no-store");

    return response;
  }

  const authCookieNames = request.cookies
    .getAll()
    .map(({ name }) => name)
    .filter(isAuthCookieName);

  const client = createClient({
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
        Object.entries(headers ?? {}).forEach(([name, value]) => {
          response.headers.set(name, value);
        });
      },
    },
  });

  try {
    const result = await client.auth.getUser();

    if (authCookieNames.length > 0 && isRejectedSessionLookup(result.data.user, result.error)) {
      authCookieNames.forEach((name) => request.cookies.delete(name));
      response = NextResponse.next({ request });
      authCookieNames.forEach((name) => response.cookies.delete(name));
    }
  } catch {
    // Private entry points make their own authorization decision.
  }

  response.headers.set("Cache-Control", "private, no-store");

  return response;
}
