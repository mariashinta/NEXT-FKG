import { expect, test, type Page } from "@playwright/test";
import { qaAdminEnvironment } from "./fixtures/qa-admin";

async function openLogin(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/login", { waitUntil: "networkidle" });
}

async function capture(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `tmp/FE-S6-02-login-${name}.png`, fullPage: true });
}

async function expectNoPageOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );

  expect(overflow).toBe(false);
}

test("AC-UI-001.02 keeps the identity panel and form side by side at 1440 and 900 px", async ({
  page,
}) => {
  for (const width of [1440, 900]) {
    await openLogin(page, width);

    const panel = page.getByTestId("login-brand-panel");
    const form = page.locator("form");

    await expect(panel).toBeVisible();
    await expect(form).toBeVisible();
    await expect(form.getByRole("textbox", { name: "Alamat surel" })).toHaveCSS(
      "font-size",
      "16px",
    );
    await expect(form.getByLabel("Kata sandi")).toHaveCSS("font-size", "16px");

    const [panelBox, formBox] = await Promise.all([panel.boundingBox(), form.boundingBox()]);

    if (!panelBox || !formBox) {
      throw new Error(`Login layout is not measurable at ${width} px.`);
    }

    expect(formBox.x).toBeGreaterThanOrEqual(panelBox.x + panelBox.width);
    expect(formBox.y).toBeLessThan(panelBox.y + panelBox.height);
    expect(formBox.y + formBox.height).toBeGreaterThan(panelBox.y);
    await expectNoPageOverflow(page);
    await capture(page, String(width));
  }
});

test("AC-UI-001.02 stacks the form in one column at 390 px", async ({ page }) => {
  await openLogin(page, 390);

  const panel = page.getByTestId("login-brand-panel");
  const form = page.locator("form");

  await expect(panel).toBeHidden();
  await expect(form).toBeVisible();

  const formBox = await form.boundingBox();

  if (!formBox) {
    throw new Error("Login form is not measurable at 390 px.");
  }

  expect(formBox.x).toBeGreaterThanOrEqual(0);
  expect(formBox.x + formBox.width).toBeLessThanOrEqual(390);
  await expectNoPageOverflow(page);
  await capture(page, "390");
});

test("AC-UI-001.02 keeps the login controls reachable and visibly focused by keyboard", async ({
  page,
}) => {
  await openLogin(page, 900);

  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");

  const email = page.getByRole("textbox", { name: "Alamat surel" });
  await expect(email).toBeFocused();
  await expect(email).toHaveCSS("border-color", "rgb(52, 120, 168)");
  await capture(page, "900-focus");

  await page.keyboard.press("Tab");

  const password = page.getByLabel("Kata sandi");
  await expect(password).toBeFocused();
  await expect(password).toHaveCSS("border-color", "rgb(52, 120, 168)");

  await page.keyboard.press("Tab");

  const submit = page.getByRole("button", { name: "Masuk" });
  await expect(submit).toBeFocused();
  await expect(submit).toHaveCSS("outline-style", "solid");
  await expect(submit).toHaveCSS("outline-width", "2px");
});

test(
  "AC-AUTH-001.02 shows the generic credential error in the aligned login form",
  { tag: "@heavy" },
  async ({ page }) => {
    const environment = qaAdminEnvironment();

    await openLogin(page, 900);
    await page.getByRole("textbox", { name: "Alamat surel" }).fill(environment.QA_SEED_ADMIN_EMAIL);
    await page.getByLabel("Kata sandi").fill(`${environment.QA_SEED_ADMIN_PASSWORD}-wrong`);
    await page.getByRole("button", { name: "Masuk" }).click();

    await expect(page.locator("form").getByRole("alert")).toHaveText(
      "Alamat surel atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.",
    );
    await expect(page).toHaveURL(/\/login$/);
    await capture(page, "900-error");
  },
);

test(
  "AC-AUTH-001.01 signs in through a plain POST without JavaScript",
  { tag: "@heavy" },
  async ({ browser }) => {
    const environment = qaAdminEnvironment();

    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    });

    const page = await context.newPage();

    try {
      await page.goto("/login", { waitUntil: "networkidle" });

      await expect(page.locator("form")).toHaveAttribute("method", /post/i);
      await page
        .getByRole("textbox", { name: "Alamat surel" })
        .fill(environment.QA_SEED_ADMIN_EMAIL);
      await page.getByLabel("Kata sandi").fill(environment.QA_SEED_ADMIN_PASSWORD);
      await page.getByRole("button", { name: "Masuk" }).click();

      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByRole("banner")).toBeVisible();
      await expect(page.getByRole("heading", { name: "Masuk ke NEXT" })).toHaveCount(0);
    } finally {
      await context.close();
    }
  },
);
