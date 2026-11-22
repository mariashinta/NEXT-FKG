import "server-only";
import {
  AuthError,
  AuthApiError,
  AuthSessionMissingError,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import type { IdentityRepository } from "./types";

type IdentityProfileRepository = Pick<IdentityRepository, "findAdministratorByVerifiedAuthUserId">;

function authFailure(error: AuthError): Result<{ id: string }> {
  if (error instanceof AuthApiError && error.status === 429) {
    return failure("RATE_LIMITED", "Authentication rate limit reached.");
  }

  if (
    error instanceof AuthSessionMissingError ||
    (error instanceof AuthApiError && [400, 401, 403].includes(error.status))
  ) {
    return failure("UNAUTHENTICATED", "Authentication was rejected.");
  }

  return failure("DEPENDENCY_UNAVAILABLE", "Authentication service is unavailable.");
}

function clearFailure(error: AuthError): Result<null> {
  if (
    error instanceof AuthSessionMissingError ||
    (error instanceof AuthApiError && error.status === 401)
  ) {
    return success(null);
  }

  return failure("DEPENDENCY_UNAVAILABLE", "Authentication service is unavailable.");
}

export function createSupabaseIdentityRepository(
  client: SupabaseClient,
  profileRepository: IdentityProfileRepository,
  clearLocalSession: () => Promise<void> | void,
): IdentityRepository {
  return {
    async signInWithPassword(credentials) {
      const { data, error } = await client.auth.signInWithPassword(credentials);

      if (error) {
        return authFailure(error);
      }

      if (!data.user || !data.session) {
        return failure("UNAUTHENTICATED", "Authentication did not create a session.");
      }

      return success({ id: data.user.id });
    },
    async getVerifiedAuthUser() {
      const { data, error } = await client.auth.getUser();

      if (error) {
        return authFailure(error);
      }

      if (!data.user) {
        return failure("UNAUTHENTICATED", "No authenticated user.");
      }

      return success({ id: data.user.id });
    },
    findAdministratorByVerifiedAuthUserId(authUserId) {
      return profileRepository.findAdministratorByVerifiedAuthUserId(authUserId);
    },
    async signOut() {
      try {
        const { error } = await client.auth.signOut({ scope: "local" });
        await clearLocalSession();

        return error ? clearFailure(error) : success(null);
      } catch (error) {
        await clearLocalSession();

        return error instanceof AuthError
          ? clearFailure(error)
          : failure("DEPENDENCY_UNAVAILABLE", "Authentication service is unavailable.");
      }
    },
    async clearSession() {
      await clearLocalSession();
    },
  };
}
