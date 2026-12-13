import { mkdir } from "node:fs/promises";
import { expect, type Download, type Page } from "@playwright/test";
import type { DhunWiringFixture } from "./dhun-wiring";

export async function captureDhunWiringState(page: Page, name: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S3-06-${name}.png`, fullPage: true });
}

export async function downloadDhunFormat(
  page: Page,
  classId: string,
  format: "pdf" | "xlsx",
  examType: "uas" | "uts",
): Promise<Download> {
  await page.getByLabel("Format ekspor").selectOption(format);

  const responsePromise = page.waitForResponse((response) =>
    response
      .url()
      .includes(`/api/classes/${classId}/documents/dhun?format=${format}&examType=${examType}`),
  );

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh Dokumen" }).click();

  const [response, download] = await Promise.all([responsePromise, downloadPromise]);

  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");

  return download;
}

export async function enrollTwoStudentsAndSaveGradesViaUi(
  page: Page,
  fixture: DhunWiringFixture,
): Promise<void> {
  const nav = page.getByRole("navigation", { name: "Navigasi detail kelas" });

  await nav.getByRole("link", { name: "Mahasiswa" }).click();
  await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/mahasiswa$`), {
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Tambah peserta" }).click();

  const dialog = page.getByRole("dialog", { name: "Pilih mahasiswa" });

  const firstBox = dialog.getByRole("checkbox", {
    name: `${fixture.students.first.nim} — ${fixture.students.first.name}`,
  });

  await expect(firstBox).toBeVisible({ timeout: 15_000 });
  await firstBox.check();
  await dialog
    .getByRole("checkbox", {
      name: `${fixture.students.second.nim} — ${fixture.students.second.name}`,
    })
    .check();
  await dialog.getByRole("button", { name: "Simpan pilihan" }).click();
  await expect(page.getByText(/2 dari \d+ mahasiswa/)).toBeVisible();

  await nav.getByRole("link", { name: "Input Nilai" }).click();
  await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/nilai$`), {
    timeout: 20_000,
  });
  await page.getByLabel(`Nilai angka untuk ${fixture.students.first.name}`).fill("0");
  await page.getByRole("button", { name: "Simpan nilai" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "1 perubahan nilai berhasil disimpan." }),
  ).toBeVisible();

  await page.getByLabel("Jenis input nilai").selectOption("huruf");
  await page.getByLabel(`Nilai huruf untuk ${fixture.students.second.name}`).selectOption("B+");
  await page.getByRole("button", { name: "Simpan nilai" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "1 perubahan nilai berhasil disimpan." }),
  ).toBeVisible();
}

export async function updatePjmkAndPengampuViaUi(
  page: Page,
  fixture: DhunWiringFixture,
): Promise<void> {
  const nav = page.getByRole("navigation", { name: "Navigasi detail kelas" });

  await nav.getByRole("link", { name: "Dosen" }).click();
  await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/dosen$`), {
    timeout: 20_000,
  });
  await expect(page.getByRole("heading", { name: "Dosen Penguji" })).toHaveCount(0);

  await page
    .getByRole("combobox", { name: "Pilih dosen PJMK" })
    .selectOption(fixture.lecturers.replacementPjmk.id);
  await page.getByRole("button", { name: "Simpan penugasan" }).click();

  const pjmkRegion = page.getByRole("region", {
    name: "Penanggung Jawab Mata Kuliah (PJMK)",
  });

  await expect(
    pjmkRegion.getByText(fixture.lecturers.replacementPjmk.name, { exact: true }),
  ).toBeVisible();

  await page
    .getByRole("button", {
      name: `Hapus ${fixture.lecturers.initialPengampu.name} dari penugasan`,
    })
    .click();

  await page.getByRole("button", { name: "Tambah pengampu" }).click();
  const dialog = page.getByRole("dialog", { name: "Tambah Dosen Pengampu" });

  await dialog
    .getByRole("checkbox", { name: new RegExp(fixture.lecturers.pengampuOne.name) })
    .check();
  await dialog
    .getByRole("checkbox", { name: new RegExp(fixture.lecturers.pengampuTwo.name) })
    .check();
  await dialog.getByRole("button", { name: "Tambahkan pilihan" }).click();
  await expect(dialog).toBeHidden();

  await nav.getByRole("link", { name: "Daftar Hadir Ujian & Nilai" }).click();
  await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/dhu$`), {
    timeout: 20_000,
  });

  const document = page.getByRole("article", { name: "Isi dokumen DHUN" });
  const firstRow = document.getByRole("row").filter({ hasText: fixture.students.first.nim });
  const secondRow = document.getByRole("row").filter({ hasText: fixture.students.second.nim });

  await expect(
    firstRow.getByRole("cell", { name: fixture.students.first.name, exact: true }),
  ).toBeVisible();
  await expect(firstRow.getByRole("cell", { name: "0", exact: true })).toBeVisible();
  await expect(firstRow.getByRole("cell", { name: "E", exact: true })).toBeVisible();
  await expect(
    secondRow.getByRole("cell", { name: fixture.students.second.name, exact: true }),
  ).toBeVisible();
  await expect(secondRow.getByRole("cell", { name: "—", exact: true })).toBeVisible();
  await expect(secondRow.getByRole("cell", { name: "B+", exact: true })).toBeVisible();
  await expect(document).toContainText(fixture.lecturers.replacementPjmk.name);
  await expect(document).toContainText(fixture.lecturers.pengampuOne.name);
  await expect(document).toContainText(fixture.lecturers.pengampuTwo.name);
  await expect(document).not.toContainText(fixture.lecturers.initialPengampu.name);
  await expect(document).not.toContainText("Daftar Dosen Penguji");
  await expect(page.getByLabel(/Filter (Kelas|Mata Kuliah|Semester)/i)).toHaveCount(0);
  await expect(page.getByText(/Ringkasan Berkas Ekspor/i)).toHaveCount(0);

  await page.getByLabel("Jenis ujian").selectOption("uts");
  await expect(document).toContainText("Ujian Tengah Semester (UTS)");
  await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeEnabled();
  await captureDhunWiringState(page, "preview-after-ui-mutation");
}
