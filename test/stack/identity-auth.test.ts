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

const storedAuthSessionSchema = z
  .object({ expires_at: z.number(), refresh_token: z.string() })
  .passthrough();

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

  expireSessionWithRejectedRefresh(): number {
    const sessionCookies = [...this.cookies.values()]
      .filter(({ name }) => name === AUTH_COOKIE_NAME || name.startsWith(`${AUTH_COOKIE_NAME}.`))
      .sort((left, right) => {
        const leftChunk = Number(left.name.split(".").at(-1));
        const rightChunk = Number(right.name.split(".").at(-1));

        return leftChunk - rightChunk;
      });

    const firstCookie = sessionCookies[0];

    const encodedSession = sessionCookies.map(({ value }) => value).join("");

    if (!firstCookie || !encodedSession.startsWith("base64-")) {
      throw new Error("Auth session cookie was not written in the expected format.");
    }

    const session = storedAuthSessionSchema.parse(
      JSON.parse(Buffer.from(encodedSession.slice("base64-".length), "base64url").toString("utf8")),
    );

    const expiresAt = Math.floor(Date.now() / 1000) - 1;

    const expiredSession = {
      ...session,
      expires_at: expiresAt,
      refresh_token: Buffer.from(`rejected-${randomUUID()}`).toString("base64url"),
    };

    const replacement = `base64-${Buffer.from(JSON.stringify(expiredSession)).toString("base64url")}`;
    const encodedReplacement = encodeURIComponent(replacement);

    for (const { name } of sessionCookies) {
      this.cookies.delete(name);
    }

    for (
      let offset = 0, index = 0;
      offset < encodedReplacement.length;
      offset += 3180, index += 1
    ) {
      const name =
        encodedReplacement.length <= 3180 ? AUTH_COOKIE_NAME : `${AUTH_COOKIE_NAME}.${index}`;

      const value = decodeURIComponent(encodedReplacement.slice(offset, offset + 3180));

      this.cookies.set(name, { ...firstCookie, name, value });
    }

    return expiresAt;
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

  it("AC-AUTH-001.03 rejects and clears an expired session when refresh is unavailable", async () => {
    const temporaryUser = await createTemporaryUser();
    const cookieStore = new TestCookieStore();

    const signIn = await createAuthClient(cookieStore).auth.signInWithPassword({
      email: temporaryUser.email,
      password: temporaryUser.password,
    });

    expect(signIn.error).toBeNull();
    expect(cookieStore.getAll().length).toBeGreaterThan(0);

    const expiredAt = cookieStore.expireSessionWithRejectedRefresh();
    expect(expiredAt).toBeLessThanOrEqual(Math.floor(Date.now() / 1000));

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

  it("AC-AUTH-001.02 maps provider password throttling to the generic login error", async () => {
    const user = await createTemporaryUser();
    const service = createService(new TestCookieStore());

    const failedSignIn = () =>
      service.signIn({ email: user.email, password: "wrong-password-value" });

    const firstFailure = await failedSignIn();
    const secondFailure = await failedSignIn();
    const throttledFailure = await failedSignIn();

    expect(firstFailure).toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: loginErrorMessage },
    });

    expect(secondFailure).toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: loginErrorMessage },
    });

    expect(throttledFailure).toMatchObject({
      ok: false,
      error: { code: "RATE_LIMITED", message: loginErrorMessage },
    });
  }, 60_000);
});
