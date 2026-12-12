import { expect, test } from "@playwright/test";
import {
  cleanupSemesterManagementFixture,
  createClassReference,
  createSemester,
  expectClassRetained,
  findUnusedStartYear,
  type ClassReference,
} from "./fixtures/semester-management";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

test("AC-MD-002.01 AC-MD-002.02 AC-MD-002.03 AC-MD-002.04 wires semester management to PostgreSQL", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  const startYear = await findUnusedStartYear(config.DATABASE_URL, session.user.id);
  let fixture: ClassReference | undefined;

  try {
    await page.goto("/master-data/tahun-ajaran");
    await expect(
      page.getByRole("heading", { exact: true, name: "Tahun Ajaran & Semester" }),
    ).toBeVisible();

    await createSemester(page, startYear, "Ganjil", true);
    await createSemester(page, startYear, "Genap", false);

    const oddRow = page.getByRole("row", {
      name: new RegExp(`${startYear}/${startYear + 1}.*Ganjil`),
    });

    const evenRow = page.getByRole("row", {
      name: new RegExp(`${startYear}/${startYear + 1}.*Genap`),
    });

    await page
      .getByRole("button", { name: `Aktifkan Semester Genap ${startYear}/${startYear + 1}` })
      .click();
    await expect(oddRow.getByText("Aktif", { exact: true })).toBeVisible();
    await expect(evenRow.getByText("Aktif", { exact: true })).toBeVisible();

    await page.reload();
    await expect(oddRow.getByText("Aktif", { exact: true })).toBeVisible();
    await expect(evenRow.getByText("Aktif", { exact: true })).toBeVisible();

    fixture = await createClassReference(config.DATABASE_URL, session.user.id, startYear);
    await page
      .getByRole("button", { name: `Hapus Semester Genap ${startYear}/${startYear + 1}` })
      .click();
    await page.getByRole("button", { name: "Konfirmasi hapus" }).click();

    await expect(page.getByRole("dialog")).toContainText(
      "Semester masih memiliki kelas dan tidak dapat dihapus.",
    );
    await expect(evenRow).toContainText("Aktif");
    await expectClassRetained(config.DATABASE_URL, session.user.id, fixture.classId);

    await page.reload();
    await expect(evenRow).toContainText("Aktif");
  } finally {
    await cleanupSemesterManagementFixture(
      config.DATABASE_URL,
      session.user.id,
      startYear,
      fixture,
    );
  }
});
