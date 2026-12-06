import { expect, test } from "@playwright/test";
import {
  cleanupClassInformationFixture,
  createClassInformationFixture,
} from "./fixtures/class-information";
import {
  captureClassListState,
  seedClassListFixture,
  seedClassListPagination,
} from "./fixtures/class-list-summary";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

test("AC-KL-004.02 keeps filters applied while paging through class summaries", async ({
  page,
}) => {
  test.setTimeout(120_000);

  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  const fixture = await createClassInformationFixture(config.DATABASE_URL, session.user.id);

  try {
    const summary = await seedClassListFixture(config.DATABASE_URL, session.user.id, fixture);
    await seedClassListPagination(config.DATABASE_URL, session.user.id, fixture, summary);

    await page.goto("/kelas", { waitUntil: "networkidle" });
    await page.getByLabel("Filter semester").selectOption(fixture.semesterId);
    await page.getByLabel("Filter Program Studi").selectOption(fixture.programId);
    await page.getByRole("button", { name: "Terapkan filter" }).click();

    await expect(page).toHaveURL(new RegExp(`semesterId=${fixture.semesterId}`));
    await expect(page).toHaveURL(new RegExp(`programId=${fixture.programId}`));
    const pagination = page.getByRole("navigation", { name: "Paginasi kelas" });
    await expect(pagination).toContainText("Halaman 1 dari 2");
    await expect(page.getByRole("row").filter({ hasText: summary.className })).toHaveCount(0);
    await captureClassListState(page, "filtered-page-one");

    await pagination.getByRole("link", { name: "Halaman berikutnya" }).click();
    await expect(page).toHaveURL(new RegExp(`page=2.*semesterId=${fixture.semesterId}`));
    await expect(page).toHaveURL(new RegExp(`programId=${fixture.programId}`));
    await expect(page.getByRole("navigation", { name: "Paginasi kelas" })).toContainText(
      "Halaman 2 dari 2",
    );
    const row = page.getByRole("row").filter({ hasText: summary.className });
    await expect(row).toBeVisible();
    await expect(row).toContainText(summary.courseCode);
    await captureClassListState(page, "filtered-page-two-summary");
  } finally {
    await cleanupClassInformationFixture(config.DATABASE_URL, session.user.id, fixture);
  }
});
