import { expect, test, type Page } from "@playwright/test";
import { z } from "zod";

const qaCredentialsSchema = z.object({
  QA_SEED_ADMIN_EMAIL: z.email(),
  QA_SEED_ADMIN_PASSWORD: z.string().min(12),
});

test.use({ trace: "off", video: "off" });

function qaCredentials() {
  return qaCredentialsSchema.parse(process.env);
}

async function submitLogin(page: Page, password: string): Promise<void> {
  const credentials = qaCredentials();

  await page.goto("/login");
  await page.getByRole("textbox", { name: "Alamat surel" }).fill(credentials.QA_SEED_ADMIN_EMAIL);
  await page.getByLabel("Kata sandi").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
}

test(
  "AC-AUTH-001.02 shows a generic error for rejected credentials",
  { tag: "@heavy" },
  async ({ page }) => {
    const credentials = qaCredentials();

    await submitLogin(page, `${credentials.QA_SEED_ADMIN_PASSWORD}-wrong`);

    await expect(page.locator("form").getByRole("alert")).toHaveText(
      "Alamat surel atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.",
    );
    await expect(page).toHaveURL(/\/login$/);
  },
);

test(
  "AC-AUTH-001.01 signs in the Administrator and opens the dashboard",
  { tag: "@heavy" },
  async ({ page }) => {
    const credentials = qaCredentials();

    await submitLogin(page, credentials.QA_SEED_ADMIN_PASSWORD);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Dasbor" })).toBeVisible();
  },
);

test(
  "AC-AUTH-001.04 signs out and requires authentication on the next private request",
  { tag: "@heavy" },
  async ({ page }) => {
    const credentials = qaCredentials();

    await page.setViewportSize({ width: 390, height: 844 });
    await submitLogin(page, credentials.QA_SEED_ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const drawer = page.getByRole("dialog", { name: "Menu Administrator" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("button", { name: "Keluar" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
  },
);
