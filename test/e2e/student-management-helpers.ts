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
