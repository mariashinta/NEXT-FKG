import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect as playwrightExpect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

const expect = playwrightExpect.configure({ timeout: 15_000 });

type LecturerImportFixture = {
  databaseDuplicateNip: string;
  repeatedFileNip: string;
  newNip: string;
};

function createFixture(): LecturerImportFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();

  return {
    databaseDuplicateNip: `I${suffix}01`,
    repeatedFileNip: `I${suffix}02`,
    newNip: `I${suffix}03`,
  };
}

async function seedImportFixture(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  fixture: LecturerImportFixture,
): Promise<void> {
  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`
      INSERT INTO academic.dosen (nip, nama, departemen)
      VALUES (${fixture.databaseDuplicateNip}, 'Dosen Sudah Ada', 'Konservasi Gigi')
    `;
  });
}

async function cleanupImportFixture(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  fixture: LecturerImportFixture,
): Promise<void> {
  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`
      DELETE FROM academic.dosen
      WHERE nip IN (
        ${fixture.databaseDuplicateNip},
        ${fixture.repeatedFileNip},
        ${fixture.newNip}
      )
    `;
  });
}

async function savedLecturerCount(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  nip: string,
): Promise<number> {
  return database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;

    const [row] = await transaction<{ count: number }[]>`
      SELECT count(*)::int AS count FROM academic.dosen WHERE nip = ${nip}
    `;

    return row?.count ?? 0;
  });
}

async function lecturerCount(page: Page): Promise<number> {
  const text = await page.getByText(/^Menampilkan \d+–\d+ dari \d+ dosen$/).textContent();
  const match = text?.match(/dari (\d+) dosen/);

  if (!match) throw new Error("Jumlah dosen tidak tampil pada daftar.");

  return Number(match[1]);
}

test("AC-MD-007.01 AC-MD-007.02 AC-MD-007.03 AC-MD-007.04 wires and refreshes lecturer import", async ({
  page,
}) => {
  test.setTimeout(120_000);

  const environment = qaAdminEnvironment();
  const session = await signInAsQaAdmin(page);
  const database = postgres(environment.DATABASE_URL, { max: 1 });
  const fixture = createFixture();

  try {
    await seedImportFixture(database, session.user.id, fixture);
    await page.goto("/master-data/dosen");
    const countBeforeImport = await lecturerCount(page);

    await page.getByRole("link", { name: "Impor dosen" }).click();
    await expect(page.getByRole("heading", { name: "Impor Dosen" })).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "Unduh templat CSV" }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe("template-import-dosen.csv");
    const downloadPath = await download.path();

    if (!downloadPath) throw new Error("Templat CSV tidak berhasil diunduh.");

    const template = await readFile(downloadPath, "utf8");
    expect(template.split(/\r?\n/, 1)[0]).toBe("nip,nama,departemen");

    const fileInput = page.getByLabel("Berkas dosen");
    await fileInput.setInputFiles({
      name: "dosen-header-kurang.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("nip,nama\n197805122003121002,Dosen Header Tidak Lengkap"),
    });
    await expect(
      page.getByRole("alert").filter({ hasText: "Kolom wajib tidak lengkap atau berulang." }),
    ).toBeVisible();

    const csv = [
      "nip,nama,departemen",
      `${fixture.databaseDuplicateNip},Duplikat Basis Data,Konservasi Gigi`,
      `${fixture.repeatedFileNip},Dosen Berulang Pertama,Periodonsia`,
      `${fixture.repeatedFileNip},Dosen Berulang Kedua,Periodonsia`,
      `${fixture.newNip},Dosen Impor Valid,Prostodonsia`,
    ].join("\n");

    await fileInput.setInputFiles({
      name: "dosen-campuran.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });

    const previewCard = page.getByRole("region", { name: "Hasil validasi impor" });

    await expect(previewCard.getByText("Siap diimpor", { exact: true }).first()).toBeVisible();
    await expect(previewCard.getByText("Dilewati", { exact: true }).first()).toBeVisible();
    await expect(
      previewCard.getByRole("row", {
        name: new RegExp(`${fixture.newNip} .*Dosen Impor Valid .*Prostodonsia`),
      }),
    ).toBeVisible();

    await page.setViewportSize({ width: 390, height: 900 });

    const standardTableWidth = await previewCard
      .getByRole("table")
      .evaluate((node) => node.scrollWidth);

    const longDepartment = "D".repeat(120);

    await fileInput.setInputFiles({
      name: "dosen-departemen-panjang.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        ["nip,nama,departemen", `${fixture.newNip},Dosen Panjang,${longDepartment}`].join("\n"),
      ),
    });

    const longPreview = page.getByRole("region", { name: "Hasil validasi impor" });

    await expect(longPreview.getByText(longDepartment, { exact: true })).toBeVisible();
    expect(await longPreview.getByRole("table").evaluate((node) => node.scrollWidth)).toBe(
      standardTableWidth,
    );

    await page.setViewportSize({ width: 1280, height: 720 });
    await fileInput.setInputFiles({
      name: "dosen-campuran.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });
    await expect(previewCard.getByText("Siap diimpor", { exact: true }).first()).toBeVisible();
    await expect.poll(() => savedLecturerCount(database, session.user.id, fixture.newNip)).toBe(0);
    await expect
      .poll(() => savedLecturerCount(database, session.user.id, fixture.repeatedFileNip))
      .toBe(0);

    await page.getByRole("button", { name: "Impor baris valid" }).click();

    await expect(page.getByText("2 baris berhasil diimpor")).toBeVisible();
    await expect(page.getByText("2 baris gagal")).toBeVisible();
    await expect(page.getByRole("row", { name: /2 NIP NIP sudah terdaftar/ })).toBeVisible();
    await expect(
      page.getByRole("row", { name: /4 NIP NIP berulang dalam berkas impor/ }),
    ).toBeVisible();
    await expect.poll(() => savedLecturerCount(database, session.user.id, fixture.newNip)).toBe(1);

    await page.getByRole("link", { name: "Kembali ke dosen" }).click();
    await expect(page.getByRole("heading", { name: "Dosen", exact: true })).toBeVisible();
    await expect.poll(() => lecturerCount(page)).toBe(countBeforeImport + 2);

    await page.getByRole("searchbox", { name: "Cari NIP atau nama" }).fill(fixture.newNip);
    await expect(page.getByRole("cell", { name: fixture.newNip, exact: true })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Dosen Impor Valid", exact: true })).toBeVisible();
  } finally {
    await cleanupImportFixture(database, session.user.id, fixture);
    await database.end();
  }
});
