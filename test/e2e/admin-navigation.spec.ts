import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

type SemesterFixture = {
  database: ReturnType<typeof postgres>;
  previousActiveSemesterIds: string[];
  semesterId: string;
  startYear: number;
};

async function createActiveSemester(administratorId: string): Promise<SemesterFixture> {
  const environment = qaAdminEnvironment();
  const database = postgres(environment.DATABASE_URL, { max: 1 });
  let semesterId = "";
  let startYear = 0;
  let previousActiveSemesterIds: string[] = [];

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;

      const active = await transaction<{ id: string }[]>`
        SELECT id FROM academic.tahun_ajaran WHERE is_active = true
      `;

      previousActiveSemesterIds = active.map(({ id }) => id);

      const [latest] = await transaction<{ year: number }[]>`
        SELECT COALESCE(MAX(tahun_mulai), 2000)::int AS year FROM academic.tahun_ajaran
      `;

      startYear = Number(latest?.year ?? 2000) + 1;

      await transaction`UPDATE academic.tahun_ajaran SET is_active = false WHERE is_active = true`;

      const [inserted] = await transaction<{ id: string }[]>`
        INSERT INTO academic.tahun_ajaran (
          id, tahun_mulai, tahun_selesai, semester, is_active
        ) VALUES (
          ${randomUUID()}, ${startYear}, ${startYear + 1}, 'Ganjil', true
        )
        RETURNING id
      `;

      if (!inserted) {
        throw new Error("Gagal membuat semester aktif untuk uji navigasi.");
      }

      semesterId = inserted.id;
    });
  } catch (error) {
    try {
      await database.begin(async (transaction) => {
        await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;

        if (semesterId) {
          await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${semesterId}`;
        }

        for (const previousId of previousActiveSemesterIds) {
          await transaction`
            UPDATE academic.tahun_ajaran SET is_active = true WHERE id = ${previousId}
          `;
        }
      });
    } finally {
      await database.end({ timeout: 5 });
    }

    throw error;
  }

  return { database, previousActiveSemesterIds, semesterId, startYear };
}

async function removeActiveSemester(
  fixture: SemesterFixture,
  administratorId: string,
): Promise<void> {
  try {
    await fixture.database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;

      for (const semesterId of fixture.previousActiveSemesterIds) {
        await transaction`
          UPDATE academic.tahun_ajaran SET is_active = true WHERE id = ${semesterId}
        `;
      }
    });
  } finally {
    await fixture.database.end({ timeout: 5 });
  }
}

async function expectNoPageOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth > window.innerWidth,
    body: document.body.scrollWidth > window.innerWidth,
  }));

  expect(overflow).toEqual({ document: false, body: false });
}

const productionLinks = [
  ["Dashboard", "/dashboard"],
  ["Manajemen Kelas", "/kelas"],
  ["Arsip", "/arsip/verifikasi"],
  ["Program Studi", "/master-data/program-studi"],
  ["Tahun Ajaran & Semester", "/master-data/tahun-ajaran"],
  ["Mata Kuliah", "/master-data/mata-kuliah"],
  ["Mahasiswa", "/master-data/mahasiswa"],
  ["Dosen", "/master-data/dosen"],
] as const;

test("FE-S6-01 keeps admin content inside the viewport at 1440 and 900", async ({ page }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);

  await signInAsQaAdmin(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/dashboard", { waitUntil: "networkidle" });

  const sidebar = page.getByRole("complementary", { name: "Navigasi utama" });

  for (const width of [1440, 900]) {
    await page.setViewportSize({ width, height: 900 });

    for (const [name, href] of productionLinks) {
      await sidebar.getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      await page.waitForLoadState("networkidle");
      await expectNoPageOverflow(page);
    }
  }

  await sidebar.getByRole("link", { name: "Mahasiswa" }).click();
  await page.getByRole("link", { name: "Impor mahasiswa" }).click();
  await expect(page).toHaveURL(/\/master-data\/mahasiswa\/impor$/);
  await expectNoPageOverflow(page);

  await sidebar.getByRole("link", { name: "Dosen" }).click();
  await page.getByRole("link", { name: "Impor dosen" }).click();
  await expect(page).toHaveURL(/\/master-data\/dosen\/impor$/);
  await expectNoPageOverflow(page);
});

test("FE-S6-01 keeps admin navigation aligned across routes and viewports", async ({ page }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const fixture = await createActiveSemester(session.user.id);

  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/dashboard", { waitUntil: "networkidle" });

    const sidebar = page.getByRole("complementary", { name: "Navigasi utama" });

    await expect(sidebar).toBeVisible();

    for (const [name, href] of productionLinks) {
      await expect(sidebar.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
    }

    await expect(sidebar.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByTestId("active-semester-indicator")).toHaveText(
      `Ganjil ${fixture.startYear}/${fixture.startYear + 1}`,
    );

    await sidebar.getByRole("link", { name: "Manajemen Kelas" }).click();
    await expect(page).toHaveURL(/\/kelas$/);
    await expect(sidebar.getByRole("link", { name: "Manajemen Kelas" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await page.setViewportSize({ width: 900, height: 900 });
    await sidebar.getByRole("link", { name: "Mahasiswa" }).click();
    await expect(page).toHaveURL(/\/master-data\/mahasiswa$/);
    await page.getByRole("link", { name: "Impor mahasiswa" }).click();
    await expect(page).toHaveURL(/\/master-data\/mahasiswa\/impor$/);
    await expect(sidebar).toBeVisible();
    expect((await sidebar.boundingBox())?.width).toBe(230);
    await expect(sidebar.getByRole("link", { name: "Mahasiswa" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expectNoPageOverflow(page);

    await sidebar.getByRole("link", { name: "Tahun Ajaran & Semester" }).click();
    await expect(page).toHaveURL(/\/master-data\/tahun-ajaran$/);
    await expectNoPageOverflow(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await sidebar.getByRole("link", { name: "Program Studi" }).click();
    await expect(page).toHaveURL(/\/master-data\/program-studi$/);
    expect((await sidebar.boundingBox())?.width).toBe(258);
    await expectNoPageOverflow(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(sidebar).toBeHidden();
    await expectNoPageOverflow(page);

    const menuButton = page.getByRole("button", { name: "Menu" });
    await menuButton.focus();
    await page.keyboard.press("Enter");

    const drawer = page.getByRole("dialog", { name: "Menu Administrator" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("link", { name: "Program Studi" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(drawer.getByRole("button", { name: "Keluar" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(menuButton).toBeFocused();

    await menuButton.click();
    await drawer.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(drawer).toBeHidden();

    await menuButton.click();
    await expect(drawer).toBeVisible();
    await page.setViewportSize({ width: 900, height: 900 });
    await expect(drawer).toBeHidden();
    await sidebar.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.setViewportSize({ width: 390, height: 844 });
    await menuButton.click();
    await drawer.getByRole("link", { name: "Manajemen Kelas" }).click();
    await expect(page).toHaveURL(/\/kelas$/);
    await expect(drawer).toBeHidden();
    await menuButton.click();
    await drawer.getByRole("link").first().click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(drawer).toBeHidden();

    await page.setViewportSize({ width: 760, height: 900 });
    await expect(sidebar).toBeHidden();

    const boundaryMenuButton = page.getByRole("button", { name: "Menu" });
    await expect(boundaryMenuButton).toBeVisible();
    await boundaryMenuButton.click();
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();

    await page.getByRole("button", { name: "Menu" }).click();
    await drawer.getByRole("link", { name: "Program Studi" }).click();
    await expect(page).toHaveURL(/\/master-data\/program-studi$/);
    await expectNoPageOverflow(page);
  } finally {
    await removeActiveSemester(fixture, session.user.id);
  }
});
