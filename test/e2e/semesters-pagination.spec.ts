import { expect, test } from "@playwright/test";
import {
  cleanupSemesterFixture,
  createLastSemesterPageFixture,
  createSemesterPaginationFixture,
} from "./fixtures/semester-pagination";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

test("AC-MD-002.01 lets an administrator edit the 101st persisted semester", async ({ page }) => {
  test.setTimeout(90_000);
  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  const fixture = await createSemesterPaginationFixture(config.DATABASE_URL, session.user.id);

  try {
    await page.goto("/master-data/tahun-ajaran");

    for (let currentPage = 1; currentPage < 5; currentPage += 1) {
      await page.getByRole("link", { name: "Halaman berikutnya" }).click();
      await expect(page).toHaveURL(new RegExp(`[?&]page=${currentPage + 1}(?:&|$)`));
    }

    const targetRow = page.getByRole("row", {
      name: new RegExp(
        `${fixture.target.startYear}/${fixture.target.endYear}.*${fixture.target.term}`,
      ),
    });

    await expect(targetRow).toBeVisible();
    await targetRow.getByRole("button", { name: "Ubah" }).click();
    await expect(page.getByRole("dialog")).toContainText("Ubah semester");
    await expect(page.getByLabel("Tahun mulai")).toHaveValue(String(fixture.target.startYear));
  } finally {
    await cleanupSemesterFixture(config.DATABASE_URL, session.user.id, fixture.ids);
  }
});

test("AC-MD-002.04 redirects after deleting the only row on page two", async ({ page }) => {
  test.setTimeout(90_000);
  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  const fixture = await createLastSemesterPageFixture(config.DATABASE_URL, session.user.id);

  try {
    await page.goto("/master-data/tahun-ajaran");

    for (let currentPage = 1; currentPage < fixture.page; currentPage += 1) {
      await page.getByRole("link", { name: "Halaman berikutnya" }).click();
      await expect(page).toHaveURL(new RegExp(`[?&]page=${currentPage + 1}(?:&|$)`));
    }

    const targetRow = page.getByRole("row", {
      name: new RegExp(`${fixture.target.startYear}/${fixture.target.endYear}.*Ganjil`),
    });

    await expect(targetRow).toBeVisible();
    await targetRow.getByRole("button", { name: "Hapus Semester" }).click();
    await page.getByRole("button", { name: "Konfirmasi hapus" }).click();

    await expect(page).toHaveURL(new RegExp(`[?&]page=${fixture.previousPage}(?:&|$)`));
    await expect(page.getByRole("row")).toHaveCount(fixture.remainingCount + 1);
    await expect(targetRow).not.toBeVisible();
  } finally {
    await cleanupSemesterFixture(config.DATABASE_URL, session.user.id, fixture.ids);
  }
});
