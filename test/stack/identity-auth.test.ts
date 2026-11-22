import { randomUUID } from "node:crypto";
import type { CookieOptions, CookieMethodsServer } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { createIdentityService } from "@/modules/identity";
import { createSupabaseIdentityRepository } from "@/modules/identity/supabase-repository";
import { AUTH_COOKIE_NAME, createSupabaseAuthClient } from "@/server/supabase-auth-client";

const integrationEnvironment = z
  .object({
    APP_ENV: z.literal("test"),
    SUPABASE_URL: z.string().url(),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    SUPABASE_AUTH_ADMIN_KEY: z.string().min(1),
  })
  .parse(process.env);

const loginErrorMessage =
  "Alamat surel atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.";

const adminClient = createClient(
  integrationEnvironment.SUPABASE_URL,
  integrationEnvironment.SUPABASE_AUTH_ADMIN_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

const temporaryUserIds: string[] = [];

type StoredCookie = { name: string; value: string; options: CookieOptions };

class TestCookieStore {
  private readonly cookies = new Map<string, StoredCookie>();

  readonly methods: CookieMethodsServer = {
    getAll: () => [...this.cookies.values()].map(({ name, value }) => ({ name, value })),
    setAll: (cookiesToSet) => {
      for (const cookie of cookiesToSet) {
        if (cookie.options.maxAge === 0) {
          this.cookies.delete(cookie.name);
        } else {
          this.cookies.set(cookie.name, cookie);
        }
      }
    },
  };

  getAll(): StoredCookie[] {
    return [...this.cookies.values()];
  }

  clearLocalSession(): void {
    for (const name of this.cookies.keys()) {
      if (name === AUTH_COOKIE_NAME || name.startsWith(`${AUTH_COOKIE_NAME}.`)) {
        this.cookies.delete(name);
      }
    }
  }
}

function createAuthClient(cookieStore: TestCookieStore) {
  return createSupabaseAuthClient({
    supabaseUrl: integrationEnvironment.SUPABASE_URL,
    publishableKey: integrationEnvironment.SUPABASE_PUBLISHABLE_KEY,
    secureCookies: false,
    cookies: cookieStore.methods,
  });
}

function createService(cookieStore: TestCookieStore, administratorIds: string[] = []) {
  const client = createAuthClient(cookieStore);

  const profileRepository = {
    async findAdministratorByVerifiedAuthUserId(authUserId: string) {
      return administratorIds.includes(authUserId)
        ? { id: authUserId, fullName: "Admin Akademik", role: "admin" as const }
        : null;
    },
  };

  const repository = createSupabaseIdentityRepository(client, profileRepository, () =>
    cookieStore.clearLocalSession(),
  );

  return createIdentityService(repository);
}

async function createTemporaryUser(): Promise<{ id: string; email: string; password: string }> {
  const email = `auth-${randomUUID()}@example.test`;
  const password = `Test-${randomUUID()}-Pass9!`;

  const { data, error } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (error || !data.user) {
    throw new Error("Could not create a temporary local Auth user.", { cause: error });
  }

  temporaryUserIds.push(data.user.id);

  return { id: data.user.id, email, password };
}

describe("Supabase Administrator authentication", () => {
  afterAll(async () => {
    await Promise.all(temporaryUserIds.map((userId) => adminClient.auth.admin.deleteUser(userId)));
  });

  it("AC-AUTH-001.01 verifies credentials, admin profile, and HttpOnly session cookies", async () => {
    const administrator = await createTemporaryUser();
    const cookieStore = new TestCookieStore();
    const service = createService(cookieStore, [administrator.id]);

    const result = await service.signIn({
      email: administrator.email,
      password: administrator.password,
    });

    expect(result).toMatchObject({ ok: true, data: { role: "admin" } });
    expect(cookieStore.getAll().length).toBeGreaterThan(0);
    expect(cookieStore.getAll().every(({ options }) => options.httpOnly === true)).toBe(true);
    expect(cookieStore.getAll().every(({ options }) => options.sameSite === "lax")).toBe(true);
    expect(cookieStore.getAll().every(({ options }) => options.path === "/")).toBe(true);
  }, 30_000);

  it("AC-AUTH-001.02 uses one message for wrong credentials and a missing admin profile", async () => {
    const user = await createTemporaryUser();

    const wrongPassword = await createService(new TestCookieStore()).signIn({
      email: user.email,
      password: "wrong-password-value",
    });

    const unknownEmail = await createService(new TestCookieStore()).signIn({
      email: `missing-${randomUUID()}@example.test`,
      password: "wrong-password-value",
    });

    const unprivilegedUser = await createTemporaryUser();
    const noProfileCookies = new TestCookieStore();
    const noProfile = await createService(noProfileCookies).signIn(unprivilegedUser);

    expect(wrongPassword).toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: loginErrorMessage },
    });
    expect(unknownEmail).toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: loginErrorMessage },
    });
    expect(noProfile).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN", message: loginErrorMessage },
    });
    expect(noProfileCookies.getAll()).toEqual([]);
  }, 30_000);

  it("AC-AUTH-001.03 rejects and clears a session after its Auth user is removed", async () => {
    const temporaryUser = await createTemporaryUser();
    const cookieStore = new TestCookieStore();

    const signIn = await createAuthClient(cookieStore).auth.signInWithPassword({
      email: temporaryUser.email,
      password: temporaryUser.password,
    });

    expect(signIn.error).toBeNull();
    expect(cookieStore.getAll().length).toBeGreaterThan(0);

    const { error } = await adminClient.auth.admin.deleteUser(temporaryUser.id);
    expect(error).toBeNull();

    const result = await createService(cookieStore).requireAdministrator();

    expect(result).toMatchObject({ ok: false, error: { code: "UNAUTHENTICATED" } });
    expect(cookieStore.getAll()).toEqual([]);
  }, 30_000);

  it("AC-AUTH-001.04 clears the local session and requires sign-in again", async () => {
    const administrator = await createTemporaryUser();
    const cookieStore = new TestCookieStore();
    const service = createService(cookieStore, [administrator.id]);

    const login = await service.signIn({
      email: administrator.email,
      password: administrator.password,
    });

    expect(login.ok).toBe(true);

    const logout = await service.signOut();
    const nextRequest = await createService(cookieStore).requireAdministrator();

    expect(logout).toEqual({ ok: true, data: null });
    expect(nextRequest).toMatchObject({ ok: false, error: { code: "UNAUTHENTICATED" } });
    expect(cookieStore.getAll()).toEqual([]);
  }, 30_000);
});
