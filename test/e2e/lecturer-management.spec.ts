import { createClient, type Session } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { z } from "zod";

const qaCredentialsSchema = z.object({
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

async function signInAsQaAdmin(page: Page): Promise<void> {
  const credentials = qaCredentialsSchema.parse(process.env);

  const supabase = createClient(credentials.SUPABASE_URL, credentials.SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const signIn = await supabase.auth.signInWithPassword({
    email: credentials.QA_SEED_ADMIN_EMAIL,
    password: credentials.QA_SEED_ADMIN_PASSWORD,
  });

  expect(signIn.error).toBeNull();

  if (!signIn.data.session) {
    throw new Error("QA Administrator sign-in did not return a session.");
  }

  await page.context().addCookies([sessionCookie(signIn.data.session)]);
}

test(
  "FE-S1-11 traps keyboard focus in the lecturer dialog and restores its trigger",
  { tag: "@heavy" },
  async ({ page }) => {
    await signInAsQaAdmin(page);
    await page.goto("/master-data/dosen");

    const trigger = page.getByRole("button", { name: "Tambah dosen" });
    await trigger.focus();
    await page.keyboard.press("Enter");

    const dialog = page.getByRole("dialog", { name: "Tambah dosen" });
    const closeButton = dialog.getByRole("button", { name: "Tutup dialog" });
    const submitButton = dialog.getByRole("button", { name: "Simpan dosen" });
    await expect(dialog).toBeVisible();
    await expect(closeButton).toBeFocused();

    await page.keyboard.press("Shift+Tab");
    await expect(submitButton).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(closeButton).toBeFocused();
    await page.keyboard.press("Escape");

    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  },
);
