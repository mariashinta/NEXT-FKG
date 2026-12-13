import { createClient, type Session } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";
import { qaAdminEnvironment } from "./qa-admin";

export async function signInThroughLoginForm(page: Page): Promise<Session> {
  const config = qaAdminEnvironment();

  const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const signIn = await supabase.auth.signInWithPassword({
    email: config.QA_SEED_ADMIN_EMAIL,
    password: config.QA_SEED_ADMIN_PASSWORD,
  });

  expect(signIn.error).toBeNull();

  if (!signIn.data.session) throw new Error("QA Administrator sign-in did not return a session.");

  await page.goto("/login");
  await page.getByRole("textbox", { name: "Alamat surel" }).fill(config.QA_SEED_ADMIN_EMAIL);
  await page.getByLabel("Kata sandi").fill(config.QA_SEED_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 20_000 });

  return signIn.data.session;
}
