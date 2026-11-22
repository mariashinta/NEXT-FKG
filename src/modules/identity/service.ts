import { failure, success } from "@/modules/shared";
import type { ApiError, Result } from "@/modules/shared";
import { administratorSchema, signInCredentialsSchema } from "./schemas";
import type { Administrator, IdentityRepository, SignInCredentials } from "./types";

const generalLoginMessage =
  "Alamat surel atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.";

const accessDeniedMessage = "Akses Administrator diperlukan.";
const expiredSessionMessage = "Sesi tidak berlaku. Silakan masuk kembali.";
const serviceUnavailableMessage = "Layanan autentikasi tidak tersedia. Coba lagi nanti.";

export type IdentityService = {
  signIn(credentials: SignInCredentials): Promise<Result<Administrator>>;
  requireAdministrator(): Promise<Result<Administrator>>;
  signOut(): Promise<Result<null>>;
};

function signInFailure(error: ApiError): Result<Administrator> {
  if (error.code === "UNAUTHENTICATED") {
    return failure("UNAUTHENTICATED", generalLoginMessage);
  }

  if (error.code === "RATE_LIMITED") {
    return failure("RATE_LIMITED", generalLoginMessage);
  }

  if (error.code === "FORBIDDEN") {
    return failure("FORBIDDEN", generalLoginMessage);
  }

  return failure("DEPENDENCY_UNAVAILABLE", serviceUnavailableMessage);
}

function sessionFailure(error: ApiError): Result<Administrator> {
  if (error.code === "UNAUTHENTICATED") {
    return failure("UNAUTHENTICATED", expiredSessionMessage);
  }

  return failure("DEPENDENCY_UNAVAILABLE", serviceUnavailableMessage);
}

async function clearSessionBestEffort(repository: IdentityRepository): Promise<void> {
  try {
    await repository.clearSession();
  } catch {
    // Request contexts without cookie-write access are refreshed by Next.js Proxy.
  }
}

async function findAdministrator(
  repository: IdentityRepository,
  authUserId: string,
): Promise<Administrator | null> {
  const administrator = await repository.findAdministratorByVerifiedAuthUserId(authUserId);

  return administrator ? administratorSchema.parse(administrator) : null;
}

export function createIdentityService(repository: IdentityRepository): IdentityService {
  return {
    async signIn(credentials: SignInCredentials) {
      const parsed = signInCredentialsSchema.safeParse(credentials);

      if (!parsed.success) {
        return failure("VALIDATION_ERROR", "Periksa kembali alamat surel dan kata sandi.");
      }

      let authenticatedUser: Result<{ id: string }>;

      try {
        authenticatedUser = await repository.signInWithPassword(parsed.data);
      } catch {
        return failure("DEPENDENCY_UNAVAILABLE", serviceUnavailableMessage);
      }

      if (!authenticatedUser.ok) {
        return signInFailure(authenticatedUser.error);
      }

      try {
        const administrator = await findAdministrator(repository, authenticatedUser.data.id);

        if (!administrator) {
          await clearSessionBestEffort(repository);

          return failure("FORBIDDEN", generalLoginMessage);
        }

        return success(administrator);
      } catch {
        await clearSessionBestEffort(repository);

        return failure("DEPENDENCY_UNAVAILABLE", serviceUnavailableMessage);
      }
    },
    async requireAdministrator() {
      let authenticatedUser: Result<{ id: string }>;

      try {
        authenticatedUser = await repository.getVerifiedAuthUser();
      } catch {
        return failure("DEPENDENCY_UNAVAILABLE", serviceUnavailableMessage);
      }

      if (!authenticatedUser.ok) {
        if (authenticatedUser.error.code === "UNAUTHENTICATED") {
          await clearSessionBestEffort(repository);
        }

        return sessionFailure(authenticatedUser.error);
      }

      try {
        const administrator = await findAdministrator(repository, authenticatedUser.data.id);

        if (!administrator) {
          await clearSessionBestEffort(repository);

          return failure("FORBIDDEN", accessDeniedMessage);
        }

        return success(administrator);
      } catch {
        return failure("DEPENDENCY_UNAVAILABLE", serviceUnavailableMessage);
      }
    },
    async signOut() {
      let authenticatedUser: Result<{ id: string }>;

      try {
        authenticatedUser = await repository.getVerifiedAuthUser();
      } catch {
        await clearSessionBestEffort(repository);

        return failure("DEPENDENCY_UNAVAILABLE", serviceUnavailableMessage);
      }

      if (!authenticatedUser.ok) {
        await clearSessionBestEffort(repository);

        return authenticatedUser.error.code === "UNAUTHENTICATED"
          ? success(null)
          : failure("DEPENDENCY_UNAVAILABLE", serviceUnavailableMessage);
      }

      try {
        const administrator = await findAdministrator(repository, authenticatedUser.data.id);

        if (!administrator) {
          await clearSessionBestEffort(repository);

          return failure("FORBIDDEN", accessDeniedMessage);
        }
      } catch {
        await clearSessionBestEffort(repository);

        return failure("DEPENDENCY_UNAVAILABLE", serviceUnavailableMessage);
      }

      let signedOut: Result<null>;

      try {
        signedOut = await repository.signOut();
      } catch {
        await clearSessionBestEffort(repository);

        return failure("DEPENDENCY_UNAVAILABLE", serviceUnavailableMessage);
      }

      if (!signedOut.ok) {
        await clearSessionBestEffort(repository);

        return failure("DEPENDENCY_UNAVAILABLE", serviceUnavailableMessage);
      }

      return success(null);
    },
  };
}
