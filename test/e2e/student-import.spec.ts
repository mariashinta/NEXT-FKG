import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect as playwrightExpect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

const expect = playwrightExpect.configure({ timeout: 15_000 });

type StudentImportFixture = {
  duplicateNim: string;
  newNim: string;
  programCode: string;
  programId: string;
};

function createFixture(): StudentImportFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();

  return {
    duplicateNim: `I${suffix}01`,
    newNim: `I${suffix}02`,
    programCode: `IMP-${suffix}`,
    programId: randomUUID(),
  };
}

async function seedImportFixture(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  fixture: StudentImportFixture,
): Promise<void> {
  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES (${fixture.programId}, ${fixture.programCode}, 'Program Uji Impor', 'S2', 20)
    `;
    await transaction`
      INSERT INTO academic.mahasiswa (nim, nama, angkatan, program_studi_id)
      VALUES (${fixture.duplicateNim}, 'Mahasiswa Sudah Ada', ${new Date().getFullYear()}, ${fixture.programId})
    `;
  });
}

async function cleanupImportFixture(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  fixture: StudentImportFixture,
): Promise<void> {
  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`
      DELETE FROM academic.mahasiswa WHERE nim IN (${fixture.duplicateNim}, ${fixture.newNim})
    `;
    await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`;
  });
}

async function savedStudentCount(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  nim: string,
): Promise<number> {
  return database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;

    const [row] = await transaction<{ count: number }[]>`
      SELECT count(*)::int AS count FROM academic.mahasiswa WHERE nim = ${nim}
    `;

    return row?.count ?? 0;
  });
}

async function visibleStudentCount(page: Page): Promise<number> {
  const text = await page.getByText(/^Menampilkan \d+–\d+ dari \d+ mahasiswa$/).textContent();
  const match = text?.match(/dari (\d+) mahasiswa/);

  if (!match) throw new Error("Jumlah mahasiswa tidak tampil pada daftar.");

  return Number(match[1]);
}

test("AC-MD-005.01 AC-MD-005.02 AC-MD-005.03 AC-MD-005.04 AC-MD-005.05 wires and refreshes student import", async ({
  page,
}) => {
  test.setTimeout(120_000);

  const environment = qaAdminEnvironment();
  const session = await signInAsQaAdmin(page);
  const database = postgres(environment.DATABASE_URL, { max: 1 });
  const fixture = createFixture();

  try {
    await seedImportFixture(database, session.user.id, fixture);
    await page.goto("/master-data/mahasiswa");
    const countBeforeImport = await visibleStudentCount(page);

    await page.getByRole("link", { name: "Impor mahasiswa" }).click();
    await expect(page.getByRole("heading", { name: "Impor Mahasiswa" })).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "Unduh templat CSV" }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe("template-import-mahasiswa.csv");
    const downloadPath = await download.path();

    if (!downloadPath) throw new Error("Templat CSV tidak berhasil diunduh.");

    const template = await readFile(downloadPath, "utf8");
    expect(template.split(/\r?\n/, 1)[0]).toBe(
      "nim,nama,kode_prodi,angkatan,status,email,no_telepon",
    );

    const fileInput = page.getByLabel("Berkas mahasiswa");
    await fileInput.setInputFiles({
      name: "mahasiswa-rusak.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from("This is not an XLSX workbook."),
    });
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "Struktur XLSX tidak sah atau melebihi batas pemrosesan." }),
    ).toBeVisible();

    const csv = [
      "nim,nama,kode_prodi,angkatan,status,email,no_telepon",
      `${fixture.duplicateNim},Duplikat,${fixture.programCode},${new Date().getFullYear()},aktif,,`,
      `${fixture.newNim},Mahasiswa Impor,${fixture.programCode},${new Date().getFullYear()},aktif,,`,
    ].join("\n");

    await fileInput.setInputFiles({
      name: "mahasiswa-campuran.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });

    const previewCard = page.getByRole("region", { name: "Hasil pemeriksaan baris" });

    await expect(previewCard.getByText("Siap diimpor", { exact: true })).toBeVisible();
    await expect(previewCard.getByText("Dilewati", { exact: true })).toBeVisible();
    await expect.poll(() => savedStudentCount(database, session.user.id, fixture.newNim)).toBe(0);

    await page.getByRole("button", { name: "Impor baris valid" }).click();

    await expect(page.getByText("1 baris berhasil diimpor")).toBeVisible();
    await expect(page.getByText("1 baris gagal")).toBeVisible();
    await expect(page.getByRole("row", { name: /2 NIM NIM sudah terdaftar/ })).toBeVisible();
    await expect.poll(() => savedStudentCount(database, session.user.id, fixture.newNim)).toBe(1);

    const longIdentifier = "A".repeat(256);

    await page.setViewportSize({ width: 390, height: 900 });
    await fileInput.setInputFiles({
      name: "mahasiswa-nim-panjang.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        [
          "nim,nama,kode_prodi,angkatan",
          `${longIdentifier},Nama Panjang,${fixture.programCode},${new Date().getFullYear()}`,
        ].join("\n"),
      ),
    });

    const longPreview = page.getByRole("region", { name: "Hasil pemeriksaan baris" });
    const longCell = longPreview.getByRole("cell", { name: longIdentifier, exact: true });

    await expect(longPreview.getByText("Gagal", { exact: true })).toBeVisible();
    expect(
      await longPreview.getByRole("table").evaluate((node) => node.scrollWidth),
    ).toBeLessThanOrEqual(700);
    expect(await longCell.evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(
      (await longCell.evaluate((node) => node.clientWidth)) + 1,
    );

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.getByRole("link", { name: "Kembali ke mahasiswa" }).click();
    await expect(page.getByRole("heading", { name: "Mahasiswa", exact: true })).toBeVisible();
    await expect.poll(() => visibleStudentCount(page)).toBe(countBeforeImport + 1);

    await page
      .getByRole("searchbox", { name: "Cari NIM atau nama mahasiswa" })
      .fill(fixture.newNim);
    await page.getByRole("searchbox", { name: "Cari NIM atau nama mahasiswa" }).press("Enter");

    const importedRow = page.getByRole("row").filter({
      has: page.getByRole("rowheader", { name: fixture.newNim, exact: true }),
    });

    await expect(
      importedRow.getByRole("cell", { name: "Mahasiswa Impor", exact: true }),
    ).toBeVisible();
  } finally {
    await cleanupImportFixture(database, session.user.id, fixture);
    await database.end();
  }
});
