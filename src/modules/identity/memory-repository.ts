import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { administratorSchema } from "./schemas";
import type { Administrator, IdentityRepository, SignInCredentials } from "./types";

export const scaffoldAdministrator = administratorSchema.parse({
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
});

/** In-memory service adapter for unit tests; production requests use Supabase Auth. */
export class MemoryIdentityRepository implements IdentityRepository {
  private authenticatedUserId: string | null = scaffoldAdministrator.id;

  constructor(private readonly signInCredentials?: SignInCredentials) {}

  async signInWithPassword(credentials: SignInCredentials): Promise<Result<{ id: string }>> {
    if (
      !this.signInCredentials ||
      credentials.email !== this.signInCredentials.email ||
      credentials.password !== this.signInCredentials.password
    ) {
      return failure("UNAUTHENTICATED", "Credentials were rejected.");
    }

    this.authenticatedUserId = scaffoldAdministrator.id;

    return success({ id: scaffoldAdministrator.id });
  }

  async getVerifiedAuthUser(): Promise<Result<{ id: string }>> {
    return this.authenticatedUserId
      ? success({ id: this.authenticatedUserId })
      : failure("UNAUTHENTICATED", "No authenticated user.");
  }

  async findAdministratorByVerifiedAuthUserId(authUserId: string): Promise<Administrator | null> {
    return authUserId === scaffoldAdministrator.id ? scaffoldAdministrator : null;
  }

  async signOut(): Promise<Result<null>> {
    await this.clearSession();

    return success(null);
  }

  async clearSession(): Promise<void> {
    this.authenticatedUserId = null;
  }
}
