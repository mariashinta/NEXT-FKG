import { expect, test, type Page } from "@playwright/test";
import {
  createProgramBatch,
  createReferencedProgram,
  readProgramByCode,
  referencedProgramCounts,
  removeProgramByCode,
  removeProgramsByPrefix,
  removeReferencedProgram,
  uniqueProgramCode,
} from "./fixtures/program-management";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

async function openCreateForm(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Tambah program studi" }).click();
  await expect(page.getByRole("dialog", { name: "Tambah program studi" })).toBeVisible();
}

async function fillProgram(
  page: Page,
  program: { capacity: string; code: string; level: string; name: string },
): Promise<void> {
  await page.getByLabel("Kode", { exact: true }).fill(program.code);
  await page.getByLabel("Nama program studi", { exact: true }).fill(program.name);
  await page.getByLabel("Jenjang", { exact: true }).selectOption(program.level);
  await page.getByLabel("Kapasitas", { exact: true }).fill(program.capacity);
}

async function createProgram(
  page: Page,
  program: { capacity: string; code: string; level: string; name: string },
): Promise<void> {
  await openCreateForm(page);
  await fillProgram(page, program);
  await page.getByRole("button", { name: "Simpan program studi" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
}

test("AC-MD-001.01 saves a program to the database and keeps it across sessions", async ({
  page,
}) => {
  const session = await signInAsQaAdmin(page);
  const { DATABASE_URL } = qaAdminEnvironment();
  const code = uniqueProgramCode();
  const name = "Program Studi Playwright";

  try {
    await page.goto("/master-data/program-studi");
    await createProgram(page, { capacity: "24", code, level: "S2", name });

    const row = page.getByRole("row", { name: new RegExp(`${code}.*${name}.*S2.*24`) });

    await expect(row).toBeVisible();
    await expect.poll(() => new URL(page.url()).searchParams.get("search")).toBe(code);
    expect(await readProgramByCode(DATABASE_URL, session.user.id, code)).toMatchObject({
      code,
      defaultCapacity: 24,
      level: "S2",
      name,
    });

    await page.reload();
    await expect(row).toBeVisible();

    const otherSession = await page.context().newPage();

    try {
      await otherSession.goto(`/master-data/program-studi?search=${encodeURIComponent(code)}`);
      await expect(
        otherSession.getByRole("row", { name: new RegExp(`${code}.*${name}`) }),
      ).toBeVisible();
    } finally {
      await otherSession.close();
    }
  } finally {
    await removeProgramByCode(DATABASE_URL, session.user.id, code);
  }
});

test("AC-MD-001.02 saves edits and shows the latest list row and details", async ({ page }) => {
  const session = await signInAsQaAdmin(page);
  const { DATABASE_URL } = qaAdminEnvironment();
  const code = uniqueProgramCode();
  const updatedName = "Program Studi Playwright Terbaru";

  try {
    await page.goto("/master-data/program-studi");
    await createProgram(page, {
      capacity: "24",
      code,
      level: "S2",
      name: "Program Studi Sebelum Diubah",
    });

    await page.getByRole("button", { name: `Ubah ${code}` }).click();
    await page.getByLabel("Nama program studi", { exact: true }).fill(updatedName);
    await page.getByLabel("Jenjang", { exact: true }).selectOption("S3");
    await page.getByLabel("Kapasitas", { exact: true }).fill("36");
    await page.getByRole("button", { name: "Simpan program studi" }).click();

    const updatedRow = page.getByRole("row", {
      name: new RegExp(`${code}.*${updatedName}.*S3.*36`),
    });

    await expect(updatedRow).toBeVisible();
    expect(await readProgramByCode(DATABASE_URL, session.user.id, code)).toMatchObject({
      defaultCapacity: 36,
      level: "S3",
      name: updatedName,
    });

    await page.reload();
    await expect(updatedRow).toBeVisible();
    await updatedRow.getByRole("button", { name: `Lihat ${code}` }).click();
    await expect(page.getByRole("dialog", { name: "Rincian program studi" })).toContainText(
      updatedName,
    );
    await expect(page.getByRole("dialog")).toContainText("36");
  } finally {
    await removeProgramByCode(DATABASE_URL, session.user.id, code);
  }
});

test("AC-MD-001.03 rejects invalid fields and a duplicate code while keeping the draft", async ({
  page,
}) => {
  const session = await signInAsQaAdmin(page);
  const { DATABASE_URL } = qaAdminEnvironment();
  const code = uniqueProgramCode();

  try {
    await page.goto("/master-data/program-studi");
    await createProgram(page, {
      capacity: "20",
      code,
      level: "S2",
      name: "Program Kode Ganda",
    });

    await openCreateForm(page);
    await page.getByRole("button", { name: "Simpan program studi" }).click();

    const dialog = page.getByRole("dialog", { name: "Tambah program studi" });

    await expect(dialog.getByText("Kode program studi wajib diisi.")).toBeVisible();
    await expect(dialog.getByText("Nama program studi wajib diisi.")).toBeVisible();
    await expect(dialog.getByText("Jenjang harus PPDGS, S2, atau S3.")).toBeVisible();
    await expect(dialog.getByText("Kapasitas wajib berupa angka.")).toBeVisible();

    await fillProgram(page, { capacity: "30", code, level: "S3", name: "Program Kedua" });
    await page.getByRole("button", { name: "Simpan program studi" }).click();

    await expect(dialog.getByRole("alert")).toHaveText("Kode program studi sudah digunakan.");
    await expect(dialog.getByLabel("Kode", { exact: true })).toHaveValue(code);
    await expect(dialog.getByLabel("Nama program studi", { exact: true })).toHaveValue(
      "Program Kedua",
    );
    await expect
      .poll(() => readProgramByCode(DATABASE_URL, session.user.id, code))
      .toMatchObject({
        name: "Program Kode Ganda",
      });
  } finally {
    await removeProgramByCode(DATABASE_URL, session.user.id, code);
  }
});

test("AC-MD-001.04 refuses deleting a referenced program and retains its data", async ({
  page,
}) => {
  const session = await signInAsQaAdmin(page);
  const { DATABASE_URL } = qaAdminEnvironment();
  const fixture = await createReferencedProgram(DATABASE_URL, session.user.id);

  try {
    await page.goto(`/master-data/program-studi?search=${encodeURIComponent(fixture.code)}`);

    const row = page.getByRole("row", {
      name: new RegExp(`${fixture.code}.*Program Referensi Uji`),
    });

    await expect(row).toBeVisible();
    await row.getByRole("button", { name: `Hapus ${fixture.code}` }).click();
    await page.getByRole("button", { name: "Konfirmasi hapus" }).click();

    await expect(
      page.getByRole("alert").filter({ hasText: "Program studi masih digunakan" }),
    ).toHaveText("Program studi masih digunakan dan tidak dapat dihapus.");
    await expect(row).toBeVisible();
    expect(await referencedProgramCounts(DATABASE_URL, session.user.id, fixture)).toEqual({
      classes: 1,
      courses: 1,
      programs: 1,
    });

    await page.reload();
    await expect(row).toBeVisible();
  } finally {
    await removeReferencedProgram(DATABASE_URL, session.user.id, fixture);
  }
});

test("review F1 aligns repeated query parameters with controls and rows", async ({ page }) => {
  const session = await signInAsQaAdmin(page);
  const { DATABASE_URL } = qaAdminEnvironment();
  const fixture = await createProgramBatch(DATABASE_URL, session.user.id, 26);
  const [firstCode, secondCode] = fixture.codes;
  const search = page.getByRole("searchbox", { name: "Cari kode atau nama program studi" });
  const level = page.getByLabel("Filter jenjang", { exact: true });

  try {
    await page.goto(
      `/master-data/program-studi?search=${encodeURIComponent(firstCode)}` +
        `&search=${encodeURIComponent(secondCode)}`,
    );

    await expect(search).toHaveValue(firstCode);
    await expect(page.getByRole("row", { name: new RegExp(firstCode) })).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(secondCode) })).toHaveCount(0);

    await page.goto(
      `/master-data/program-studi?search=${encodeURIComponent(fixture.prefix)}` +
        "&level=PPDGS&level=S2",
    );

    await expect(level).toHaveValue("PPDGS");
    await expect(page.getByText("Program studi tidak ditemukan.")).toBeVisible();

    await page.goto(
      `/master-data/program-studi?search=${encodeURIComponent(fixture.prefix)}` + "&page=2&page=1",
    );

    await expect(page.getByText("Halaman 2 dari 2")).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: fixture.prefix })).toHaveCount(1);
    await expect(page.getByRole("row", { name: new RegExp(`${fixture.prefix}025`) })).toBeVisible();
  } finally {
    await removeProgramsByPrefix(DATABASE_URL, session.user.id, fixture.prefix);
  }
});

test("FE-S6-14 filters and pages live program rows from the database", async ({ page }) => {
  const session = await signInAsQaAdmin(page);
  const { DATABASE_URL } = qaAdminEnvironment();
  const fixture = await createProgramBatch(DATABASE_URL, session.user.id, 26);

  try {
    await page.goto(`/master-data/program-studi?search=${encodeURIComponent(fixture.prefix)}`);

    const rows = page.getByRole("row").filter({ hasText: fixture.prefix });

    await expect(rows).toHaveCount(25);
    await expect(page.getByText("Halaman 1 dari 2")).toBeVisible();

    await page.getByRole("button", { name: "Halaman berikutnya" }).click();

    await expect(page.getByText("Halaman 2 dari 2")).toBeVisible();
    await expect(rows).toHaveCount(1);
    await expect(page.getByRole("row", { name: new RegExp(`${fixture.prefix}025`) })).toBeVisible();

    await page.goto("/master-data/program-studi?search=PROGRAM-YANG-TIDAK-ADA");
    await expect(page.getByText("Program studi tidak ditemukan.")).toBeVisible();
    await expect(page.getByText("Belum ada program studi.")).not.toBeVisible();
  } finally {
    await removeProgramsByPrefix(DATABASE_URL, session.user.id, fixture.prefix);
  }
});
