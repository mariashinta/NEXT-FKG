import { expect as playwrightExpect, type Page } from "@playwright/test";

const expect = playwrightExpect.configure({ timeout: 15_000 });

export async function createStudent(
  page: Page,
  nim: string,
  name: string,
  programId: string,
): Promise<void> {
  await page.getByRole("button", { name: "Tambah mahasiswa" }).click();
  await page.getByLabel("NIM", { exact: true }).fill(nim);
  await page.getByLabel("Nama mahasiswa", { exact: true }).fill(name);
  await page.getByLabel("Angkatan", { exact: true }).fill(String(new Date().getFullYear()));
  await page.getByLabel("Program Studi", { exact: true }).selectOption(programId);
  await page.getByRole("button", { name: "Simpan mahasiswa" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

export async function searchFor(page: Page, nim: string): Promise<void> {
  const search = page.getByRole("searchbox", { name: "Cari NIM atau nama mahasiswa" });

  await search.fill(nim);
  await search.press("Enter");
  await expect(page).toHaveURL(new RegExp(`[?&]search=${nim}`));
  await page.waitForLoadState("load");
  await expect(page.getByRole("row", { name: new RegExp(nim) })).toBeVisible();
}

export async function expectPageRecovery(page: Page, nimPrefix: string): Promise<void> {
  const lastStudentOnPageTwo = `${nimPrefix}99`;
  await page.getByRole("button", { name: `Hapus ${lastStudentOnPageTwo}` }).click();
  await page.getByRole("button", { name: "Konfirmasi hapus" }).click();
  await expect(page.getByText("26 mahasiswa ditemukan")).toBeVisible();
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1);

  const onlyStudentOnPageTwo = `${nimPrefix}25`;
  await page.getByRole("button", { name: `Hapus ${onlyStudentOnPageTwo}` }).click();
  await page.getByRole("button", { name: "Konfirmasi hapus" }).click();
  await expect(page).toHaveURL(new RegExp(`[?&]search=${nimPrefix}(?:&|$)`));
  await expect(page).not.toHaveURL(/[?&]page=2(?:&|$)/);
  await expect(page.getByRole("searchbox", { name: "Cari NIM atau nama mahasiswa" })).toHaveValue(
    nimPrefix,
  );
  await expect(page.getByText("25 mahasiswa ditemukan")).toBeVisible();
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(25);
}
