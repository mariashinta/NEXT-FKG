import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { z } from "zod";

const localAuthEnvironment = z
  .object({
    SUPABASE_URL: z.string().url(),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    QA_SEED_ADMIN_EMAIL: z.email(),
    QA_SEED_ADMIN_PASSWORD: z.string().min(12),
  })
  .safeParse(process.env);

test("AC-AUTH-001.03 redirects private pages and refuses private downloads without a session", async ({
  page,
}) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Masuk" })).toBeVisible();

  const downloadResponse = await page.request.get(
    "/api/master-data/imports/student/template?format=csv",
  );

  expect(downloadResponse.status()).toBe(401);
  expect(downloadResponse.headers()["cache-control"]).toContain("no-store");
  await expect(downloadResponse.json()).resolves.toMatchObject({
    error: { code: "UNAUTHENTICATED" },
  });

  const sameOriginMutationResponse = await page.request.post("/api/master-data/imports/student", {
    headers: { origin: new URL(page.url()).origin },
  });

  const importMutationResponse = await page.request.post("/api/master-data/imports/student", {
    headers: { origin: "https://attacker.example" },
  });

  const archiveMutationResponse = await page.request.post(
    "/api/classes/00000000-0000-4000-8000-000000000001/archives",
    { headers: { origin: "https://attacker.example" } },
  );

  expect(sameOriginMutationResponse.status()).toBe(401);
  expect(importMutationResponse.status()).toBe(403);
  expect(archiveMutationResponse.status()).toBe(403);
});

test("AC-AUTH-001.03 rechecks a private page after its session expires", async ({ page }) => {
  test.skip(
    !localAuthEnvironment.success,
    "Requires the local Supabase stack and a seeded QA admin.",
  );

  if (!localAuthEnvironment.success) return;

  const supabase = createClient(
    localAuthEnvironment.data.SUPABASE_URL,
    localAuthEnvironment.data.SUPABASE_PUBLISHABLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const signIn = await supabase.auth.signInWithPassword({
    email: localAuthEnvironment.data.QA_SEED_ADMIN_EMAIL,
    password: localAuthEnvironment.data.QA_SEED_ADMIN_PASSWORD,
  });

  expect(signIn.error).toBeNull();
  expect(signIn.data.session).not.toBeNull();

  if (!signIn.data.session) return;

  const sessionCookie = (session: typeof signIn.data.session) => ({
    name: "next-fkg-auth-token",
    value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
    url: process.env.APP_ORIGIN,
    httpOnly: true,
    sameSite: "Lax" as const,
    secure: false,
  });

  await page.context().addCookies([sessionCookie(signIn.data.session)]);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.context().addCookies([
    sessionCookie({
      ...signIn.data.session,
      expires_at: Math.floor(Date.now() / 1000) - 1,
      refresh_token: Buffer.from(`rejected-${randomUUID()}`).toString("base64url"),
    }),
  ]);
  await page
    .getByRole("navigation", { name: "Navigasi Administrator" })
    .getByRole("link", { name: "Kelas", exact: true })
    .click();

  await expect(page).toHaveURL(/\/login$/);
});
