import { randomUUID } from "node:crypto";
import type { CookieMethodsServer, CookieOptions } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { createIdentityService, findAdministratorByVerifiedAuthUserId } from "@/modules/identity";
import { createSupabaseIdentityRepository } from "@/modules/identity/supabase-repository";
import { closeDatabase } from "@/server/db/database";
import { AUTH_COOKIE_NAME, createSupabaseAuthClient } from "@/server/supabase-auth-client";

const stackEnv = z
  .object({
    APP_ENV: z.literal("test"),
    DATABASE_MIGRATION_URL: z.string().url(),
    SUPABASE_URL: z.string().url(),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    SUPABASE_AUTH_ADMIN_KEY: z.string().min(1),
  })
  .parse(process.env);

const migrationSql = postgres(stackEnv.DATABASE_MIGRATION_URL, { max: 1 });

const authAdminClient = createClient(stackEnv.SUPABASE_URL, stackEnv.SUPABASE_AUTH_ADMIN_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const temporaryAuthUserIds: string[] = [];

class MemoryCookieJar {
  private readonly cookies = new Map<
    string,
    { name: string; value: string; options: CookieOptions }
  >();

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

  size(): number {
    return this.cookies.size;
  }

  clearLocal(): void {
    for (const name of this.cookies.keys()) {
      if (name === AUTH_COOKIE_NAME || name.startsWith(`${AUTH_COOKIE_NAME}.`)) {
        this.cookies.delete(name);
      }
    }
  }
}

function createAuthService(jar: MemoryCookieJar) {
  const client = createSupabaseAuthClient({
    supabaseUrl: stackEnv.SUPABASE_URL,
    publishableKey: stackEnv.SUPABASE_PUBLISHABLE_KEY,
    secureCookies: false,
    cookies: jar.methods,
  });

  const repository = createSupabaseIdentityRepository(
    client,
    { findAdministratorByVerifiedAuthUserId },
    () => jar.clearLocal(),
  );

  return { client, service: createIdentityService(repository) };
}

describe("administrator profile revocation boundary", () => {
  afterAll(async () => {
    for (const userId of temporaryAuthUserIds.splice(0)) {
      await migrationSql`DELETE FROM academic.profiles WHERE id = ${userId}`;
      await authAdminClient.auth.admin.deleteUser(userId);
    }

    await closeDatabase();
    await migrationSql.end({ timeout: 5 });
  });

  it("AC-UMUM.01 immediately rejects valid Auth accounts without or with revoked admin profiles and clears session cookies", async () => {
    const email = `non-admin-${randomUUID()}@example.test`;
    const password = `RlsBoundary-${randomUUID()}`;

    const created = await authAdminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    expect(created.error).toBeNull();

    const userId = created.data.user?.id;

    if (!userId) {
      throw new Error("Expected Supabase Auth user ID.");
    }

    temporaryAuthUserIds.push(userId);

    const jarWithoutProfile = new MemoryCookieJar();

    const { client: rawClient, service: unprivilegedService } =
      createAuthService(jarWithoutProfile);

    const rawSignIn = await rawClient.auth.signInWithPassword({ email, password });

    expect(rawSignIn.error).toBeNull();
    expect(jarWithoutProfile.size()).toBeGreaterThan(0);

    const noProfileCheck = await unprivilegedService.requireAdministrator();

    expect(noProfileCheck).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "Akses Administrator diperlukan." },
    });
    expect(jarWithoutProfile.size()).toBe(0);

    await migrationSql`
      INSERT INTO academic.profiles (id, full_name, role)
      VALUES (${userId}, 'Admin Sementara', 'admin')
    `;

    const jarWithProfile = new MemoryCookieJar();
    const { service: promotedService } = createAuthService(jarWithProfile);

    const loginResult = await promotedService.signIn({ email, password });

    expect(loginResult.ok).toBe(true);
    expect(jarWithProfile.size()).toBeGreaterThan(0);

    const authorizedBeforeRevoke = await promotedService.requireAdministrator();

    expect(authorizedBeforeRevoke.ok).toBe(true);

    await migrationSql`DELETE FROM academic.profiles WHERE id = ${userId}`;

    const revokedCheck = await promotedService.requireAdministrator();

    expect(revokedCheck).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "Akses Administrator diperlukan." },
    });
    expect(jarWithProfile.size()).toBe(0);
  }, 30_000);
});
