import { failure } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { signInCredentialsSchema } from "@/modules/identity";
import type { Administrator, SignInCredentials } from "@/modules/identity";

export type SignInActionState = Result<Administrator> | null;

export type SignOutActionState = Result<null> | null;

export type IdentityActionDependencies = {
  signIn(credentials: SignInCredentials): Promise<Result<Administrator>>;
  signOut(): Promise<Result<null>>;
  redirect(path: string): void;
};

export function createIdentityActionHandlers(dependencies: IdentityActionDependencies) {
  return {
    async signIn(
      _previousState: SignInActionState,
      formData: FormData,
    ): Promise<SignInActionState> {
      const credentials = signInCredentialsSchema.safeParse({
        email: formData.get("email"),
        password: formData.get("password"),
      });

      if (!credentials.success) {
        return failure("VALIDATION_ERROR", "Periksa kembali alamat surel dan kata sandi.");
      }

      const result = await dependencies.signIn(credentials.data);

      if (result.ok) {
        dependencies.redirect("/dashboard");
      }

      return result;
    },
    async signOut(
      _previousState: SignOutActionState,
      _formData: FormData,
    ): Promise<SignOutActionState> {
      const result = await dependencies.signOut();

      if (result.ok) {
        dependencies.redirect("/login");
      }

      return result;
    },
  };
}
