import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { CookieMethodsServer, CookieOptionsWithName } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

export const AUTH_COOKIE_NAME = "next-fkg-auth-token";

type SupabaseAuthClientOptions = {
  supabaseUrl: string;
  publishableKey: string;
  cookies: CookieMethodsServer;
  secureCookies: boolean;
};

export function createSupabaseAuthClient({
  supabaseUrl,
  publishableKey,
  cookies,
  secureCookies,
}: SupabaseAuthClientOptions): SupabaseClient {
  const cookieOptions: CookieOptionsWithName = {
    name: AUTH_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies,
    path: "/",
  };

  return createServerClient(supabaseUrl, publishableKey, { cookies, cookieOptions });
}
