import type { Result } from "@/modules/shared";

export type Administrator = {
  id: string;
  fullName: string;
  role: "admin";
};

export type SignInCredentials = {
  email: string;
  password: string;
};

export type IdentityRepository = {
  signInWithPassword(credentials: SignInCredentials): Promise<Result<{ id: string }>>;
  getVerifiedAuthUser(): Promise<Result<{ id: string }>>;
  findAdministratorByVerifiedAuthUserId(authUserId: string): Promise<Administrator | null>;
  signOut(): Promise<Result<null>>;
  clearSession(): Promise<void>;
};
