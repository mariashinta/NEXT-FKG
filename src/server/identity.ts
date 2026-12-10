import "server-only";
import { cookies, headers } from "next/headers";
import { failure } from "@/modules/shared";
import type { ApiError, Result } from "@/modules/shared";
import { createIdentityService, findAdministratorByVerifiedAuthUserId } from "@/modules/identity";
import type { Administrator, IdentityService, SignInCredentials } from "@/modules/identity";
import { createSupabaseIdentityRepository } from "@/modules/identity/supabase-repository";
import { readEnvironment } from "@/server/config";
import {
  MAINTENANCE_UNAVAILABLE_MESSAGE,
  runWithApplicationWorkPermit,
} from "@/server/system/work-gate";
import {
  forbiddenOriginResult,
  rejectCrossOriginRequest,
  verifyOriginValue,
} from "./identity-origin";
import { AUTH_COOKIE_NAME, createSupabaseAuthClient } from "./supabase-auth-client";

const serviceUnavailableMessage = "Layanan autentikasi tidak tersedia. Coba lagi nanti.";
const expiredSessionMessage = "Sesi tidak berlaku. Silakan masuk kembali.";

async function createRequestIdentityService(): Promise<IdentityService> {
  const environment = readEnvironment();

  if (!environment.SUPABASE_URL || !environment.SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Supabase Auth is not configured.");
  }

  const cookieStore = await cookies();

  const client = createSupabaseAuthClient({
    supabaseUrl: environment.SUPABASE_URL,
    publishableKey: environment.SUPABASE_PUBLISHABLE_KEY,
    secureCookies: environment.APP_ENV === "production",
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components cannot write cookies; src/proxy.ts persists refreshes.
        }
      },
    },
  });

  async function clearLocalSession(): Promise<void> {
    for (const cookie of cookieStore.getAll()) {
      if (cookie.name === AUTH_COOKIE_NAME || cookie.name.startsWith(`${AUTH_COOKIE_NAME}.`)) {
        cookieStore.delete(cookie.name);
      }
    }
  }

  return createIdentityService(
    createSupabaseIdentityRepository(
      client,
      { findAdministratorByVerifiedAuthUserId },
      clearLocalSession,
    ),
  );
}

async function withIdentityService<T>(
  operation: (service: IdentityService) => Promise<Result<T>>,
): Promise<Result<T>> {
  return runWithApplicationWorkPermit(
    async () => {
      try {
        return await operation(await createRequestIdentityService());
      } catch {
        return failure("DEPENDENCY_UNAVAILABLE", serviceUnavailableMessage);
      }
    },
    () => failure("DEPENDENCY_UNAVAILABLE", MAINTENANCE_UNAVAILABLE_MESSAGE),
  );
}

/** Reject Server Action invocations whose Origin header does not match APP_ORIGIN. */
export async function verifyServerActionOrigin(): Promise<Result<null>> {
  try {
    const requestHeaders = await headers();

    return verifyOriginValue(requestHeaders.get("origin"));
  } catch {
    return forbiddenOriginResult();
  }
}

export function signInAdministrator(
  credentials: SignInCredentials,
): Promise<Result<Administrator>> {
  return withIdentityService((service) => service.signIn(credentials));
}

export async function requireAdministrator(): Promise<Result<Administrator>> {
  return runWithApplicationWorkPermit(
    async () => {
      try {
        const cookieStore = await cookies();

        const hasSessionCookie = cookieStore
          .getAll()
          .some(({ name }) => name === AUTH_COOKIE_NAME || name.startsWith(`${AUTH_COOKIE_NAME}.`));

        if (!hasSessionCookie) {
          return failure("UNAUTHENTICATED", expiredSessionMessage);
        }
      } catch {
        return failure("DEPENDENCY_UNAVAILABLE", serviceUnavailableMessage);
      }

      return withIdentityService((service) => service.requireAdministrator());
    },
    () => failure("DEPENDENCY_UNAVAILABLE", MAINTENANCE_UNAVAILABLE_MESSAGE),
  );
}

/** Require a verified same-origin request and an active Administrator session for Server Actions. */
export async function requireAdministratorAction(): Promise<Result<Administrator>> {
  const originCheck = await verifyServerActionOrigin();

  if (!originCheck.ok) return originCheck;

  return requireAdministrator();
}

export function signOutAdministrator(): Promise<Result<null>> {
  return withIdentityService((service) => service.signOut());
}

export function rejectCrossOriginMutation(request: Request): Response | null {
  return rejectCrossOriginRequest(request);
}

function statusForAuthorizationError(error: ApiError): number {
  if (error.code === "UNAUTHENTICATED") return 401;

  if (error.code === "FORBIDDEN") return 403;

  return 503;
}

export type AdministratorAuthorization =
  | { ok: true; administrator: Administrator }
  | { ok: false; response: Response };

export async function authorizeAdministrator(): Promise<AdministratorAuthorization> {
  const result = await requireAdministrator();

  if (result.ok) {
    return { ok: true, administrator: result.data };
  }

  return {
    ok: false,
    response: Response.json(
      { error: result.error },
      {
        status: statusForAuthorizationError(result.error),
        headers: { "Cache-Control": "no-store" },
      },
    ),
  };
}
