import { describe, expect, it } from "vitest";
import { failure, success } from "@/modules/shared";
import type { Administrator, SignInCredentials } from "@/modules/identity";
import { createIdentityActionHandlers } from "./identity-handler";

const admin: Administrator = {
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
};

function createHandlers(signInResult = success(admin)) {
  const signInCalls: SignInCredentials[] = [];
  const redirects: string[] = [];

  const handlers = createIdentityActionHandlers({
    async signIn(credentials) {
      signInCalls.push(credentials);

      return signInResult;
    },
    async signOut() {
      return success(null);
    },
    redirect(path) {
      redirects.push(path);
    },
  });

  return { handlers, signInCalls, redirects };
}

describe("identity action handlers", () => {
  it("AC-AUTH-001.01 validates credentials and redirects after successful sign-in", async () => {
    const { handlers, signInCalls, redirects } = createHandlers();
    const formData = new FormData();
    formData.set("email", "admin@example.test");
    formData.set("password", "correct-password");

    await handlers.signIn(null, formData);

    expect(signInCalls).toEqual([{ email: "admin@example.test", password: "correct-password" }]);
    expect(redirects).toEqual(["/dashboard"]);
  });

  it("AC-AUTH-001.02 returns the generic login failure without redirecting", async () => {
    const rejected = failure<never>(
      "UNAUTHENTICATED",
      "Alamat surel atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.",
    );

    const { handlers, redirects } = createHandlers(rejected);
    const formData = new FormData();
    formData.set("email", "admin@example.test");
    formData.set("password", "wrong-password");

    await expect(handlers.signIn(null, formData)).resolves.toEqual(rejected);

    expect(redirects).toEqual([]);
  });

  it("AC-AUTH-001.04 redirects to login after sign-out", async () => {
    const { handlers, redirects } = createHandlers();

    await handlers.signOut(null, new FormData());

    expect(redirects).toEqual(["/login"]);
  });
});
