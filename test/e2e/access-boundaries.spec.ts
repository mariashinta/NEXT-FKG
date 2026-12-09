import { randomUUID } from "node:crypto";
import { createClient, type Session } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { z } from "zod";

const accessBoundaryEnvSchema = z.object({
  APP_ORIGIN: z.string().url(),
  DATABASE_MIGRATION_URL: z.string().url(),
  SUPABASE_URL: z.string().url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_AUTH_ADMIN_KEY: z.string().min(1),
  QA_SEED_ADMIN_EMAIL: z.email(),
  QA_SEED_ADMIN_PASSWORD: z.string().min(12),
});

function readBoundaryEnvironment() {
  return accessBoundaryEnvSchema.parse(process.env);
}

function createAuthCookie(session: Session, origin: string) {
  return {
    name: "next-fkg-auth-token",
    value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
    url: origin,
    httpOnly: true,
    sameSite: "Lax" as const,
    secure: false,
  };
}

test("AC-UMUM.01 redirects unauthenticated requests across private route groups and rejects private APIs", async ({
  page,
}) => {
  test.setTimeout(90_000);

  const privateRoutes = [
    "/dashboard",
    "/master-data/program-studi",
    "/master-data/tahun-ajaran",
    "/master-data/mata-kuliah",
    "/master-data/mahasiswa",
    "/master-data/dosen",
    "/kelas",
    "/arsip/verifikasi",
  ];

  for (const route of privateRoutes) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login$/);
  }

  const privateApiRoutes = [
    "/api/archive/summary/export",
    "/api/master-data/imports/student/template?format=csv",
    "/api/classes/00000000-0000-4000-8000-000000000001/documents/dhk?format=pdf",
    "/api/classes/00000000-0000-4000-8000-000000000001/archives/00000000-0000-4000-8000-000000000002/preview",
  ];

  for (const apiRoute of privateApiRoutes) {
    const response = await page.request.get(apiRoute);

    expect(response.status()).toBe(401);
    expect(response.headers()["cache-control"]).toContain("no-store");
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "UNAUTHENTICATED" },
    });
  }
});

test(
  "AC-UMUM.01 rejects valid Auth accounts without or with revoked admin profiles and clears expired cookies",
  { tag: "@heavy" },
  async ({ page }) => {
    test.setTimeout(60_000);

    const env = readBoundaryEnvironment();

    const adminClient = createClient(env.SUPABASE_URL, env.SUPABASE_AUTH_ADMIN_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const publicClient = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const migrationSql = postgres(env.DATABASE_MIGRATION_URL, { max: 1 });

    const email = `e2e-boundary-${randomUUID()}@example.test`;
    const password = `BoundaryPass-${randomUUID()}`;
    let userId: string | undefined;

    try {
      const created = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

      expect(created.error).toBeNull();
      userId = created.data.user?.id;

      if (!userId) throw new Error("Expected Auth user ID for E2E boundary test.");

      const signIn = await publicClient.auth.signInWithPassword({ email, password });

      expect(signIn.error).toBeNull();

      const session = signIn.data.session;

      if (!session) throw new Error("Expected Auth session for unprivileged user.");

      await page.context().addCookies([createAuthCookie(session, env.APP_ORIGIN)]);
      await page.goto("/master-data/program-studi");
      await expect(page).toHaveURL(/\/login$/);

      const unprivilegedApi = await page.request.get("/api/archive/summary/export");

      expect(unprivilegedApi.status()).toBe(403);
      expect(unprivilegedApi.headers()["cache-control"]).toContain("no-store");
      await expect(unprivilegedApi.json()).resolves.toMatchObject({
        error: { code: "FORBIDDEN" },
      });

      const clearedCookies = await page.context().cookies();

      expect(clearedCookies.some((cookie) => cookie.name.startsWith("next-fkg-auth-token"))).toBe(
        false,
      );

      await migrationSql`
        INSERT INTO academic.profiles (id, full_name, role)
        VALUES (${userId}, 'Admin Sementara E2E', 'admin')
      `;

      await page.context().addCookies([createAuthCookie(session, env.APP_ORIGIN)]);
      await page.goto("/dashboard");
      await expect(page).toHaveURL(/\/dashboard$/);

      await migrationSql`DELETE FROM academic.profiles WHERE id = ${userId}`;

      await page.goto("/master-data/program-studi");
      await expect(page).toHaveURL(/\/login$/);

      const revokedApi = await page.request.get(
        "/api/master-data/imports/student/template?format=csv",
      );

      expect(revokedApi.status()).toBe(403);
      await expect(revokedApi.json()).resolves.toMatchObject({
        error: { code: "FORBIDDEN" },
      });

      const revokedCookies = await page.context().cookies();

      expect(revokedCookies.some((cookie) => cookie.name.startsWith("next-fkg-auth-token"))).toBe(
        false,
      );

      await page.context().addCookies([
        createAuthCookie(
          {
            ...session,
            expires_at: Math.floor(Date.now() / 1000) - 1,
            refresh_token: Buffer.from(`expired-${randomUUID()}`).toString("base64url"),
          },
          env.APP_ORIGIN,
        ),
      ]);

      await page.goto("/dashboard");
      await expect(page).toHaveURL(/\/login$/);

      const afterExpiredCookies = await page.context().cookies();

      expect(
        afterExpiredCookies.some((cookie) => cookie.name.startsWith("next-fkg-auth-token")),
      ).toBe(false);
    } finally {
      if (userId) {
        await migrationSql`DELETE FROM academic.profiles WHERE id = ${userId}`;
        await adminClient.auth.admin.deleteUser(userId);
      }

      await migrationSql.end({ timeout: 5 });
    }
  },
);

test(
  "AC-UMUM.01 rejects signIn Server Action requests without a matching Origin header",
  { tag: "@heavy" },
  async ({ page }) => {
    test.setTimeout(60_000);

    const env = readBoundaryEnvironment();
    let capturedActionUrl: string | null = null;
    let capturedContentType: string | null = null;
    let capturedNextAction: string | null = null;
    let capturedAccept: string | null = null;
    let capturedBody: Buffer | null = null;

    await page.goto("/login");

    await page.route("**/login", async (route) => {
      const request = route.request();

      if (request.method() === "POST") {
        const requestHeaders = await request.allHeaders();

        capturedActionUrl = request.url();
        capturedContentType = requestHeaders["content-type"] ?? null;
        capturedNextAction = requestHeaders["next-action"] ?? null;
        capturedAccept = requestHeaders.accept ?? null;
        capturedBody = request.postDataBuffer();
        await route.abort();

        return;
      }

      await route.continue();
    });

    await page.getByRole("textbox", { name: "Alamat surel" }).fill(env.QA_SEED_ADMIN_EMAIL);
    await page.getByLabel("Kata sandi").fill(env.QA_SEED_ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Masuk" }).click();

    await expect.poll(() => capturedBody !== null).toBe(true);

    if (!capturedActionUrl || !capturedContentType || !capturedBody) {
      throw new Error("Expected captured Server Action payload.");
    }

    const bodyBytes = new Uint8Array(capturedBody);

    const baseHeaders: Array<[string, string]> = [["content-type", capturedContentType]];

    if (capturedAccept) baseHeaders.push(["accept", capturedAccept]);

    if (capturedNextAction) baseHeaders.push(["next-action", capturedNextAction]);

    const missingOriginResponse = await fetch(capturedActionUrl, {
      method: "POST",
      headers: baseHeaders,
      body: bodyBytes,
      redirect: "manual",
    });

    const missingOriginCookies = missingOriginResponse.headers.getSetCookie().join("; ");

    expect(missingOriginCookies).not.toContain("next-fkg-auth-token");
    expect(missingOriginResponse.headers.get("x-nextjs-redirect")).toBeNull();

    const crossOriginResponse = await fetch(capturedActionUrl, {
      method: "POST",
      headers: [...baseHeaders, ["origin", "https://attacker.example"]],
      body: bodyBytes,
      redirect: "manual",
    });

    const crossOriginCookies = crossOriginResponse.headers.getSetCookie().join("; ");

    expect(crossOriginCookies).not.toContain("next-fkg-auth-token");
    expect(crossOriginResponse.headers.get("x-nextjs-redirect")).toBeNull();

    const sameOriginResponse = await fetch(capturedActionUrl, {
      method: "POST",
      headers: [...baseHeaders, ["origin", env.APP_ORIGIN]],
      body: bodyBytes,
      redirect: "manual",
    });

    const sameOriginCookies = sameOriginResponse.headers.getSetCookie().join("; ");

    expect(sameOriginCookies).toContain("next-fkg-auth-token");
  },
);
