import { mkdir } from "node:fs/promises";
import { expect, type Download, type Page } from "@playwright/test";
import postgres from "postgres";

async function withAdminTransaction(
  databaseUrl: string,
  administratorId: string,
  run: (transaction: postgres.TransactionSql) => Promise<void>,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await run(transaction);
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function captureFilledGradeFormWiringState(
  page: Page,
  name: string,
  fullPage = true,
): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S3-08-${name}.png`, fullPage });
}

export async function downloadFilledGradeForm(
  page: Page,
  classId: string,
  format: "pdf" | "xlsx",
): Promise<Download> {
  const preview = page.getByRole("region", { name: "Pratinjau Formulir Nilai Terisi" });
  await preview.getByLabel("Format ekspor").selectOption(format);

  const responsePromise = page.waitForResponse((response) =>
    response.url().includes(`/api/classes/${classId}/documents/filled-grade-form?format=${format}`),
  );

  const downloadPromise = page.waitForEvent("download");
  await preview.getByRole("button", { name: "Unduh Dokumen" }).click();

  const [response, download] = await Promise.all([responsePromise, downloadPromise]);

  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");

  return download;
}

export async function upsertNumericGradeInDb(
  databaseUrl: string,
  administratorId: string,
  classId: string,
  studentId: string,
  numericGrade: number,
  letterGrade: string,
): Promise<void> {
  await withAdminTransaction(databaseUrl, administratorId, async (transaction) => {
    await transaction`
      INSERT INTO academic.nilai (
        kelas_id, mahasiswa_id, metode_input, nilai_angka, nilai_huruf, input_by, revision
      ) VALUES (
        ${classId}, ${studentId}, 'angka', ${numericGrade}, ${letterGrade}, ${administratorId}, 1
      )
      ON CONFLICT (kelas_id, mahasiswa_id) DO UPDATE
      SET metode_input = 'angka',
          nilai_angka = ${numericGrade},
          nilai_huruf = ${letterGrade},
          revision = academic.nilai.revision + 1
    `;
  });
}

export async function clearFilledGradeFormGradesInDb(
  databaseUrl: string,
  administratorId: string,
  classId: string,
): Promise<void> {
  await withAdminTransaction(databaseUrl, administratorId, async (transaction) => {
    await transaction`DELETE FROM academic.nilai WHERE kelas_id = ${classId}`;
  });
}
