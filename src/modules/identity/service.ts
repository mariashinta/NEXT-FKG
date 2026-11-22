import { failure, success } from "@/modules/shared";
import { administratorSchema, signInCredentialsSchema } from "./schemas";
import type { Administrator, IdentityRepository, SignInCredentials } from "./types";
import type { Result } from "@/modules/shared";

export type IdentityService = {
  signIn(credentials: SignInCredentials): Promise<Result<Administrator>>;
  requireAdministrator(): Promise<Result<Administrator>>;
  signOut(): Promise<Result<null>>;
};

export function createIdentityService(repository: IdentityRepository): IdentityService {
  return {
    async signIn(credentials) {
      const parsed = signInCredentialsSchema.safeParse(credentials);

      if (!parsed.success) {
        return failure("VALIDATION_ERROR", "Periksa kembali alamat surel dan kata sandi.");
      }

      const administrator = repository.findAdministrator(parsed.data.email);

      if (!administrator) {
        return failure("UNAUTHENTICATED", "Alamat surel atau kata sandi tidak sesuai.");
      }

      return success(administratorSchema.parse(administrator));
    },
    async requireAdministrator() {
      return success(administratorSchema.parse(repository.findAdministrator("admin@example.test")));
    },
    async signOut() {
      return success(repository.clearSession());
    },
  };
}
