import { expect, test } from "@playwright/test";
import {
  cleanupClassInformationFixture,
  createClassInformationFixture,
} from "./fixtures/class-information";
import { captureClassListState, seedClassListFixture } from "./fixtures/class-list-summary";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

test("AC-KL-004.01 AC-KL-004.02 AC-KL-004.03 AC-KL-004.04 filters and displays class summaries", async ({
  page,
}) => {
  test.setTimeout(120_000);

  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  const fixture = await createClassInformationFixture(config.DATABASE_URL, session.user.id);

  try {
    const summary = await seedClassListFixture(config.DATABASE_URL, session.user.id, fixture);

    await page.goto("/kelas", { waitUntil: "networkidle" });
    const semesterFilter = page.getByLabel("Filter semester");
    const programFilter = page.getByLabel("Filter Program Studi");

    await expect(
      semesterFilter.getByRole("option", {
        name: `Ganjil ${fixture.semesterStartYear}/${fixture.semesterStartYear + 1} (nonaktif)`,
      }),
    ).toBeAttached();
    await semesterFilter.selectOption(fixture.semesterId);
    await programFilter.selectOption(fixture.programId);
    await page.getByRole("button", { name: "Terapkan filter" }).click();

    await expect(page).toHaveURL(new RegExp(`semesterId=${fixture.semesterId}`));
    await expect(page).toHaveURL(new RegExp(`programId=${fixture.programId}`));
    await expect(semesterFilter).toHaveValue(fixture.semesterId);
    await expect(programFilter).toHaveValue(fixture.programId);

    const row = page.getByRole("row").filter({ hasText: summary.className });

    await expect(row).toBeVisible();
    await expect(row).toContainText(summary.courseCode);
    await expect(row).toContainText(summary.courseName);
    await expect(row).toContainText(fixture.programCode);
    await expect(row).toContainText(fixture.programName);
    await expect(row).toContainText("Belum ditetapkan");
    await expect(row.getByRole("cell").nth(3)).toHaveText("0");
    await captureClassListState(page, "new-class-empty-summary");

    await semesterFilter.selectOption({
      label: `Genap ${fixture.semesterStartYear}/${fixture.semesterStartYear + 1} (nonaktif)`,
    });
    await page.getByRole("button", { name: "Terapkan filter" }).click();
    await expect(row).toHaveCount(0);
    await expect(page.getByText("Tidak ada kelas yang sesuai dengan penyaring.")).toBeVisible();
    await captureClassListState(page, "filter-no-results");

    await semesterFilter.selectOption(fixture.semesterId);
    await page.getByRole("button", { name: "Terapkan filter" }).click();
    await expect(row).toBeVisible();

    await programFilter.selectOption(fixture.otherProgramId);
    await page.getByRole("button", { name: "Terapkan filter" }).click();

    await expect(page).toHaveURL(new RegExp(`programId=${fixture.otherProgramId}`));
    await expect(page.getByText("Tidak ada kelas yang sesuai dengan penyaring.")).toBeVisible();
    await expect(page.getByRole("region", { name: "Daftar kelas" }).getByRole("alert")).toHaveCount(
      0,
    );

    await page.goto(`/kelas?semesterId=${fixture.semesterId}&semesterId=${fixture.semesterId}`, {
      waitUntil: "networkidle",
    });
    await expect(page.getByRole("region", { name: "Daftar kelas" }).getByRole("alert")).toHaveText(
      "Periksa kembali informasi kelas yang diisi.",
    );
    await captureClassListState(page, "invalid-filter-error");
  } finally {
    await cleanupClassInformationFixture(config.DATABASE_URL, session.user.id, fixture);
  }
});
