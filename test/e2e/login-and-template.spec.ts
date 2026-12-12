import { randomUUID } from "node:crypto";
import { createClient, type Session } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { z } from "zod";

const localAuthEnvironmentSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  QA_SEED_ADMIN_EMAIL: z.email(),
  QA_SEED_ADMIN_PASSWORD: z.string().min(12),
});

function sessionCookie(session: Session) {
  return {
    name: "next-fkg-auth-token",
    value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
    url: process.env.APP_ORIGIN,
    httpOnly: true,
    sameSite: "Lax" as const,
    secure: false,
  };
}

async function signInAsQaAdmin(page: Page): Promise<Session> {
  const localAuthEnvironment = localAuthEnvironmentSchema.parse(process.env);

  const supabase = createClient(
    localAuthEnvironment.SUPABASE_URL,
    localAuthEnvironment.SUPABASE_PUBLISHABLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const signIn = await supabase.auth.signInWithPassword({
    email: localAuthEnvironment.QA_SEED_ADMIN_EMAIL,
    password: localAuthEnvironment.QA_SEED_ADMIN_PASSWORD,
  });

  expect(signIn.error).toBeNull();

  if (!signIn.data.session) {
    throw new Error("QA Administrator sign-in did not return a session.");
  }

  await page.context().addCookies([sessionCookie(signIn.data.session)]);

  return signIn.data.session;
}

async function cleanupLecturer(userId: string, nip: string): Promise<void> {
  const databaseUrl = z.string().url().parse(process.env.DATABASE_URL);
  const client = postgres(databaseUrl, { max: 1 });

  try {
    await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;
      await transaction`DELETE FROM academic.dosen WHERE nip = ${nip}`;
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}

test("AC-AUTH-001.03 redirects private pages and refuses private downloads without a session", async ({
  page,
}) => {
  // CI compiles each API route on first use while this test exercises them sequentially.
  test.setTimeout(60_000);

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Masuk" })).toBeVisible();
  await expect(page.locator("form")).toHaveAttribute("method", /post/i);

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

test("AC-AUTH-001.03 renders POST for login without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });

  const page = await context.newPage();

  try {
    await page.goto("/login");

    await expect(page.locator("form")).toHaveAttribute("method", /post/i);
  } finally {
    await context.close();
  }
});

test(
  "AC-AUTH-001.03 rechecks a private page after its session expires",
  { tag: "@heavy" },
  async ({ page }) => {
    const session = await signInAsQaAdmin(page);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.context().addCookies([
      sessionCookie({
        ...session,
        expires_at: Math.floor(Date.now() / 1000) - 1,
        refresh_token: Buffer.from(`rejected-${randomUUID()}`).toString("base64url"),
      }),
    ]);
    await page.goto("/dashboard");

    await expect(page).toHaveURL(/\/login$/);
  },
);

test(
  "AC-MD-007.02 uploads lecturer CSV through the authenticated production endpoint",
  { tag: "@heavy" },
  async ({ page }) => {
    const session = await signInAsQaAdmin(page);
    const nip = `D${randomUUID().replaceAll("-", "").slice(0, 17)}`;

    try {
      await page.goto("/dashboard");
      await expect(page).toHaveURL(/\/dashboard$/);

      const response = await page.request.post("/api/master-data/imports/lecturer", {
        headers: { origin: new URL(page.url()).origin },
        multipart: {
          file: {
            name: "lecturers.csv",
            mimeType: "text/csv",
            buffer: Buffer.from(`nip,nama,departemen\n${nip},Dosen Uji,Periodonsia`),
          },
        },
      });

      expect(response.status()).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        data: { inserted: 1, failed: 0, issues: [] },
      });
    } finally {
      await cleanupLecturer(session.user.id, nip);
    }
  },
);

test(
  "AC-AUTH-001.03 keeps keyboard focus inside the mobile navigation dialog",
  { tag: "@heavy" },
  async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAsQaAdmin(page);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/dashboard$/);

    const menuButton = page.getByRole("button", { name: "Menu" });
    const logoutButton = page.getByRole("button", { name: "Keluar" });
    await menuButton.click();

    const dialog = page.getByRole("dialog", { name: "Menu Administrator" });
    const closeButton = dialog.getByRole("button", { name: "Tutup panel navigasi" });
    await expect(dialog).toBeVisible();
    await expect(closeButton).toBeFocused();

    await page.keyboard.press("Shift+Tab");
    await expect(logoutButton).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(closeButton).toBeFocused();

    for (let index = 0; index < 10; index += 1) {
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(
        true,
      );
    }

    await expect(logoutButton).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(closeButton).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(menuButton).toBeFocused();
  },
);
