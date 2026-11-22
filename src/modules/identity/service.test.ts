import { beforeEach, describe, expect, it } from "vitest";
import { createFixtureLoader } from "@tests/fixtures/loader";
import { createIdentityService } from "./service";
import { MemoryIdentityRepository } from "./memory-repository";
import { failure, success } from "@/modules/shared";
import type { IdentityRepository } from "./types";

const fixtures = createFixtureLoader({ email: "admin@example.test", password: "local-only" });
const repository = new MemoryIdentityRepository(fixtures.load());
const service = createIdentityService(repository);

describe("identity scaffold", () => {
  beforeEach(async () => {
    fixtures.reset();
    await repository.clearSession();
  });

  it("AC-AUTH-001.01 returns the Administrator after valid credentials", async () => {
    const credentials = fixtures.load();
    const result = await service.signIn(credentials);

    expect(result).toMatchObject({ ok: true, data: { role: "admin" } });
  });

  it("AC-AUTH-001.02 gives the same error for an incorrect password", async () => {
    const result = await service.signIn({
      email: "admin@example.test",
      password: "incorrect-password",
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "UNAUTHENTICATED",
        message: "Alamat surel atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.",
      },
    });
  });

  it("AC-AUTH-001.02 keeps the generic message when Auth rate-limits sign-in", async () => {
    const rateLimitedRepository: IdentityRepository = {
      async signInWithPassword() {
        return failure("RATE_LIMITED", "Provider throttled this request.");
      },
      async getVerifiedAuthUser() {
        return failure("UNAUTHENTICATED", "No authenticated user.");
      },
      async findAdministratorByVerifiedAuthUserId() {
        return null;
      },
      async signOut() {
        return success(null);
      },
      async clearSession() {},
    };

    const result = await createIdentityService(rateLimitedRepository).signIn({
      email: "admin@example.test",
      password: "incorrect-password",
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "RATE_LIMITED",
        message: "Alamat surel atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.",
      },
    });
  });

  it("AC-AUTH-001.03 refuses access without a session and profile", async () => {
    const noSession = await service.requireAdministrator();
    expect(noSession).toMatchObject({ ok: false, error: { code: "UNAUTHENTICATED" } });

    const userWithoutProfile = "b2a69c46-35ce-40fa-b771-6b21b45af8a8";

    const repository: IdentityRepository = {
      async signInWithPassword() {
        return success({ id: userWithoutProfile });
      },
      async getVerifiedAuthUser() {
        return success({ id: userWithoutProfile });
      },
      async findAdministratorByVerifiedAuthUserId() {
        return null;
      },
      async signOut() {
        return success(null);
      },
      async clearSession() {},
    };

    const protectedIdentity = createIdentityService(repository);
    const result = await protectedIdentity.requireAdministrator();

    expect(result).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN", message: "Akses Administrator diperlukan." },
    });
  });

  it("AC-AUTH-001.04 requires authentication again after sign out", async () => {
    const login = await service.signIn(fixtures.load());
    expect(login.ok).toBe(true);

    const logout = await service.signOut();
    expect(logout).toEqual({ ok: true, data: null });

    const protectedPage = await service.requireAdministrator();
    expect(protectedPage).toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED" },
    });
  });
});
