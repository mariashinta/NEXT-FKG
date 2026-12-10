import { afterEach, describe, expect, it, vi } from "vitest";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import type { Administrator, SignInCredentials } from "@/modules/identity";
import { verifyOriginValue } from "@/server/identity-origin";
import { createIdentityActionHandlers } from "./identity-handler";

const admin: Administrator = {
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
};

function createHandlers(
  signInResult: Result<Administrator> = success(admin),
  verifyOrigin: () => Promise<Result<null>> = async () => success(null),
) {
  const signInCalls: SignInCredentials[] = [];
  const signOutCalls: number[] = [];
  const redirects: string[] = [];
  let originChecks = 0;

  const handlers = createIdentityActionHandlers({
    async verifyOrigin() {
      originChecks += 1;

      return verifyOrigin();
    },
    async signIn(credentials) {
      signInCalls.push(credentials);

      return signInResult;
    },
    async signOut() {
      signOutCalls.push(1);

      return success(null);
    },
    redirect(path) {
      redirects.push(path);
    },
  });

  return {
    handlers,
    signInCalls,
    signOutCalls,
    redirects,
    getOriginChecks: () => originChecks,
  };
}

describe("identity action handlers", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("AC-AUTH-001.01 validates credentials and redirects after successful sign-in", async () => {
    const { handlers, signInCalls, redirects, getOriginChecks } = createHandlers();
    const formData = new FormData();
    formData.set("email", "admin@example.test");
    formData.set("password", "correct-password");

    await handlers.signIn(null, formData);

    expect(getOriginChecks()).toBe(1);
    expect(signInCalls).toEqual([{ email: "admin@example.test", password: "correct-password" }]);
    expect(redirects).toEqual(["/dashboard"]);
  });

  it("AC-UMUM.01 allows same-origin sign-in when APP_ORIGIN ends with a trailing slash", async () => {
    vi.stubEnv("APP_ENV", "local");
    vi.stubEnv("APP_ORIGIN", "http://127.0.0.1:3000/");

    const { handlers, signInCalls, redirects, getOriginChecks } = createHandlers(
      success(admin),
      async () => verifyOriginValue("http://127.0.0.1:3000"),
    );

    const formData = new FormData();
    formData.set("email", "admin@example.test");
    formData.set("password", "correct-password");

    await handlers.signIn(null, formData);

    expect(getOriginChecks()).toBe(1);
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
    const { handlers, redirects, getOriginChecks } = createHandlers();

    await handlers.signOut(null, new FormData());

    expect(getOriginChecks()).toBe(1);
    expect(redirects).toEqual(["/login"]);
  });

  it("AC-UMUM.01 rejects signIn and signOut when origin verification fails before any auth operation", async () => {
    const forbiddenOrigin = failure<never>("FORBIDDEN", "Origin permintaan tidak diizinkan.");

    const { handlers, signInCalls, signOutCalls, redirects } = createHandlers(
      success(admin),
      async () => forbiddenOrigin,
    );

    await expect(handlers.signIn(null, new FormData())).resolves.toEqual(forbiddenOrigin);
    await expect(handlers.signOut(null, new FormData())).resolves.toEqual(forbiddenOrigin);

    expect(signInCalls).toEqual([]);
    expect(signOutCalls).toEqual([]);
    expect(redirects).toEqual([]);
  });
});
