import { expect, test, type Page } from "@playwright/test";
import {
  createProgramListPageFixture,
  createReferencedProgram,
  readProgramByCode,
  removeProgramListPageFixture,
  referencedProgramCounts,
  removeProgramByCode,
  removeReferencedProgram,
  signInAsQaAdmin,
  uniqueProgramCode,
} from "./program-studi-fixtures";

async function openCreateForm(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Tambah program studi" }).click();
  await expect(page.getByRole("dialog", { name: "Tambah program studi" })).toBeVisible();
}

async function submitCreateProgram(page: Page, code: string, name: string): Promise<void> {
  await openCreateForm(page);
  await page.getByLabel("Kode", { exact: true }).fill(code);
  await page.getByLabel("Nama program studi", { exact: true }).fill(name);
  await page.getByLabel("Jenjang", { exact: true }).selectOption("S2");
  await page.getByLabel("Kapasitas").fill("24");
  await page.getByRole("button", { name: "Simpan program studi" }).click();
}

async function createProgram(page: Page, code: string, name: string): Promise<void> {
  await submitCreateProgram(page, code, name);
  await expect(page.getByRole("dialog")).not.toBeVisible();
}

test("AC-MD-001.01 saves a valid program and reloads it from the database", async ({ page }) => {
  const authUserId = await signInAsQaAdmin(page);
  const code = uniqueProgramCode();
  const name = "Program Studi Playwright";

  try {
    await page.goto("/master-data/program-studi");
    await createProgram(page, code, name);

    await expect(
      page.getByRole("row", { name: new RegExp(`${code}.*${name}.*S2.*24`) }),
    ).toBeVisible();
    await expect(await readProgramByCode(authUserId, code)).toMatchObject({
      code,
      name,
      level: "S2",
      defaultCapacity: 24,
    });

    await page.reload();
    await expect(page.getByRole("row", { name: new RegExp(`${code}.*${name}`) })).toBeVisible();
  } finally {
    await removeProgramByCode(authUserId, code);
  }
});

test("AC-MD-001.01 shows the 201st sorted program after saving", async ({ page }) => {
  const authUserId = await signInAsQaAdmin(page);
  const fixture = await createProgramListPageFixture(authUserId);

  try {
    await page.goto("/master-data/program-studi");
    await submitCreateProgram(page, fixture.targetCode, "Program Studi Halaman Dua");

    await expect(page).toHaveURL(
      new RegExp(`/master-data/program-studi\\?page=${fixture.expectedPage}(?:&|$)`),
      { timeout: 10_000 },
    );

    await expect(
      page.getByRole("row", {
        name: new RegExp(`${fixture.targetCode}.*Program Studi Halaman Dua`),
      }),
    ).toBeVisible();
    expect(Number(new URL(page.url()).searchParams.get("page"))).toBe(fixture.expectedPage);
    expect(fixture.expectedPage).toBeGreaterThan(4);
  } finally {
    await removeProgramListPageFixture(authUserId, fixture);
  }
});

test("AC-MD-001.02 saves edits and shows the latest list and detail", async ({ page }) => {
  const authUserId = await signInAsQaAdmin(page);
  const code = uniqueProgramCode();
  const updatedName = "Program Studi Playwright Terbaru";

  try {
    await page.goto("/master-data/program-studi");
    await createProgram(page, code, "Program Studi Sebelum Diubah");
    await page.getByRole("button", { name: `Ubah ${code}` }).click();
    await page.getByLabel("Nama program studi", { exact: true }).fill(updatedName);
    await page.getByLabel("Jenjang", { exact: true }).selectOption("S3");
    await page.getByLabel("Kapasitas").fill("36");
    await page.getByRole("button", { name: "Simpan program studi" }).click();

    const updatedRow = page.getByRole("row", {
      name: new RegExp(`${code}.*${updatedName}.*S3.*36`),
    });

    await expect(updatedRow).toBeVisible();
    await expect(await readProgramByCode(authUserId, code)).toMatchObject({
      name: updatedName,
      level: "S3",
      defaultCapacity: 36,
    });

    await updatedRow.getByRole("button", { name: `Lihat ${code}` }).click();
    await expect(page.getByRole("dialog", { name: "Rincian program studi" })).toContainText(
      updatedName,
    );
    await expect(page.getByRole("dialog")).toContainText("36");
  } finally {
    await removeProgramByCode(authUserId, code);
  }
});

test("AC-MD-001.03 rejects required fields and tells the Administrator what to fix", async ({
  page,
}) => {
  const authUserId = await signInAsQaAdmin(page);
  const code = uniqueProgramCode();

  try {
    await page.goto("/master-data/program-studi");
    await openCreateForm(page);
    await page.getByRole("button", { name: "Simpan program studi" }).click();

    const dialog = page.getByRole("dialog", { name: "Tambah program studi" });
    await expect(dialog.getByText("Kode program studi wajib diisi.")).toBeVisible();
    await expect(dialog.getByText("Nama program studi wajib diisi.")).toBeVisible();
    await expect(dialog.getByText("Jenjang harus PPDGS, S2, atau S3.")).toBeVisible();
    await expect(dialog.getByText("Kapasitas wajib berupa angka.")).toBeVisible();

    await page.getByLabel("Kode", { exact: true }).fill(code);
    await page.getByLabel("Nama program studi", { exact: true }).fill("Program Kapasitas Salah");
    await page.getByLabel("Jenjang", { exact: true }).selectOption("S2");
    await page.getByLabel("Kapasitas").fill("0");
    await page.getByRole("button", { name: "Simpan program studi" }).click();

    await expect(dialog.getByText("Kapasitas harus lebih besar dari nol.")).toBeVisible();
    await expect(dialog).toBeVisible();
    await page.getByLabel("Kapasitas").fill("24");
    await page.getByRole("button", { name: "Simpan program studi" }).click();

    await expect(dialog).not.toBeVisible();
    await expect(await readProgramByCode(authUserId, code)).toMatchObject({ defaultCapacity: 24 });
  } finally {
    await removeProgramByCode(authUserId, code);
  }
});

test("FE-S1-04 maps a duplicate-code response to the form and keeps the draft", async ({
  page,
}) => {
  const authUserId = await signInAsQaAdmin(page);
  const code = uniqueProgramCode();

  try {
    await page.goto("/master-data/program-studi");
    await createProgram(page, code, "Program Kode Ganda");
    await openCreateForm(page);
    await page.getByLabel("Kode", { exact: true }).fill(code);
    await page.getByLabel("Nama program studi", { exact: true }).fill("Program Kedua");
    await page.getByLabel("Jenjang", { exact: true }).selectOption("S3");
    await page.getByLabel("Kapasitas").fill("30");
    await page.getByRole("button", { name: "Simpan program studi" }).click();

    const duplicateError = page
      .getByRole("alert")
      .filter({ hasText: "Kode program studi sudah digunakan." });

    await expect(duplicateError).toHaveCount(1);
    await expect(duplicateError).toHaveText("Kode program studi sudah digunakan.");
    await expect(page.getByLabel("Kode", { exact: true })).toHaveValue(code);
  } finally {
    await removeProgramByCode(authUserId, code);
  }
});

test("AC-MD-001.04 refuses deleting a referenced program and retains related data", async ({
  page,
}) => {
  const authUserId = await signInAsQaAdmin(page);
  const fixture = await createReferencedProgram(authUserId);

  try {
    await page.goto("/master-data/program-studi");

    const row = page.getByRole("row", {
      name: new RegExp(`${fixture.code}.*Program Referensi Uji`),
    });

    await expect(row).toBeVisible();
    await row.getByRole("button", { name: `Hapus ${fixture.code}` }).click();
    await page.getByRole("button", { name: "Konfirmasi hapus" }).click();

    await expect(
      page.getByRole("alert").filter({ hasText: "Program studi masih digunakan" }),
    ).toBeVisible();
    await expect(row).toBeVisible();
    await expect(await referencedProgramCounts(authUserId, fixture)).toEqual({
      programs: 1,
      courses: 1,
      classes: 1,
    });
  } finally {
    await removeReferencedProgram(authUserId, fixture);
  }
});

test("FE-S1-04 shows an empty state for a live search with no matches", async ({ page }) => {
  await signInAsQaAdmin(page);
  const search = uniqueProgramCode();
  await page.goto(`/master-data/program-studi?search=${encodeURIComponent(search)}`);

  await expect(page.getByText("Program studi tidak ditemukan.")).toBeVisible();
  await expect(page.getByText("Belum ada program studi.")).not.toBeVisible();
});

test("FE-S1-04 maps an expired session error and keeps the form draft", async ({ page }) => {
  await signInAsQaAdmin(page);
  await page.goto("/master-data/program-studi");
  const code = uniqueProgramCode();
  await openCreateForm(page);
  await page.getByLabel("Kode", { exact: true }).fill(code);
  await page.getByLabel("Nama program studi", { exact: true }).fill("Program Sesi Berakhir");
  await page.getByLabel("Jenjang", { exact: true }).selectOption("S2");
  await page.getByLabel("Kapasitas").fill("24");
  await page.context().clearCookies();
  await page.getByRole("button", { name: "Simpan program studi" }).click();

  await expect(
    page.getByRole("alert").filter({ hasText: "Sesi tidak berlaku. Silakan masuk kembali." }),
  ).toHaveText("Sesi tidak berlaku. Silakan masuk kembali.");
  await expect(page.getByLabel("Kode", { exact: true })).toHaveValue(code);
  await expect(page.getByRole("dialog", { name: "Tambah program studi" })).toBeVisible();
});
