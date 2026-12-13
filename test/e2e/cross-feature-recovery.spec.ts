import { createClient, type Session } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import {
  cleanupClassArchiveWiringFixture,
  createClassArchiveWiringFixture,
  seedClassArchiveWiringFixture,
} from "./fixtures/class-archive-wiring";
import {
  EXPECTED_ARCHIVE_CSV_HEADER,
  readDownloadedArchiveCsv,
} from "./fixtures/archive-summary-wiring";
import { REAL_DHK_V1_PDF_BYTES } from "./fixtures/class-archive-preview-delete-helpers";
import { readArchiveTestEnvironment } from "./fixtures/class-archive-storage-helpers";
import { captureRecoveryState } from "./fixtures/cross-feature-recovery-screenshots";
import { qaAdminEnvironment } from "./fixtures/qa-admin";

async function signInThroughLoginForm(page: Page): Promise<Session> {
  const config = qaAdminEnvironment();

  const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const signIn = await supabase.auth.signInWithPassword({
    email: config.QA_SEED_ADMIN_EMAIL,
    password: config.QA_SEED_ADMIN_PASSWORD,
  });

  expect(signIn.error).toBeNull();

  if (!signIn.data.session) throw new Error("QA Administrator sign-in did not return a session.");

  await page.goto("/login");
  await page.getByRole("textbox", { name: "Alamat surel" }).fill(config.QA_SEED_ADMIN_EMAIL);
  await page.getByLabel("Kata sandi").fill(config.QA_SEED_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 20_000 });

  return signIn.data.session;
}

test("AC-UMUM.01 AC-UMUM.02 AC-UMUM.03 regresses login, archive save, failure recovery, and session end through Arsip", async ({
  page,
}) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);
  await page.setViewportSize({ width: 1440, height: 900 });

  const session = await signInThroughLoginForm(page);
  await expect(page.getByRole("heading", { level: 1, name: "Dasbor" })).toBeVisible();

  const environment = readArchiveTestEnvironment();
  const fixture = createClassArchiveWiringFixture();

  try {
    await seedClassArchiveWiringFixture(environment, session.user.id, fixture);

    const administratorNav = page.locator('nav[aria-label="Navigasi Administrator"]:visible');

    await administratorNav.getByRole("link", { name: "Arsip" }).click();
    await page.waitForURL(/\/arsip\/verifikasi$/);
    await expect(page.getByRole("heading", { name: "Arsip Digital" })).toBeVisible();
    await expect(page.getByRole("table", { name: "Rekap kelengkapan arsip" })).toBeVisible();

    const seededRow = page.getByRole("row", { name: new RegExp(fixture.classBName) });
    const classARow = page.getByRole("row", { name: new RegExp(fixture.classAName) });

    await expect(seededRow.getByTestId("archive-row-dhk")).toHaveText("Sudah Unggah");
    await expect(seededRow.getByTestId("archive-row-dhun")).toHaveText("Menunggu");
    await captureRecoveryState(page, "arsip-initial");

    await classARow.getByRole("link", { name: "Lihat riwayat" }).click();
    await page.waitForURL(new RegExp(`/kelas/${fixture.classAId}/arsip$`));
    await expect(page.getByRole("heading", { name: "Riwayat Arsip Kelas" })).toBeVisible();

    const statusRegion = page.getByRole("region", { name: "Status arsip kelas" });
    const historyTable = page.getByRole("table", { name: "Riwayat dokumen terunggah" });

    await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Menunggu");
    await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("0/2");

    await page.getByRole("button", { name: "Unggah dokumen" }).click();

    const firstDialog = page.getByRole("dialog", { name: "Unggah dokumen" });
    const firstFileInput = firstDialog.getByLabel("Berkas dokumen arsip");
    const firstSaveButton = firstDialog.getByRole("button", { name: "Simpan dokumen" });

    await firstDialog.getByLabel("Jenis dokumen", { exact: true }).selectOption("dhk");
    await firstFileInput.setInputFiles({
      name: "catatan-invalid.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("plain text is not an archive scan"),
    });
    await expect(firstDialog.getByRole("alert")).toContainText(/PDF, JPG, JPEG, atau PNG/);
    await expect(firstSaveButton).toBeDisabled();
    await expect(firstDialog.getByRole("status")).toHaveCount(0);
    await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Menunggu");

    const firstUploadResponse = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/classes/${fixture.classAId}/archives`) &&
        response.request().method() === "POST",
    );

    await firstFileInput.setInputFiles({
      name: "DHK_Cross_Feature.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(REAL_DHK_V1_PDF_BYTES),
    });
    await expect(firstSaveButton).toBeEnabled();
    await firstSaveButton.click();

    expect((await firstUploadResponse).status()).toBe(201);
    await expect(firstDialog).toHaveCount(0);
    await expect(page.getByTestId("archive-upload-success")).toContainText(
      "Dokumen DHK berhasil diunggah ke kelas ini.",
    );
    await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Sudah Unggah");
    await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("1/2");
    await expect(historyTable).toContainText("DHK_Cross_Feature.pdf");
    await captureRecoveryState(page, "upload-success");

    await page.reload({ waitUntil: "networkidle" });
    await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Sudah Unggah");
    await expect(historyTable).toContainText("DHK_Cross_Feature.pdf");

    await page.goto(`/arsip/verifikasi?semesterId=${fixture.semesterId}`, {
      waitUntil: "networkidle",
    });

    const stats = page.getByRole("region", { name: "Ringkasan kelengkapan arsip" });

    await expect(classARow.getByTestId("archive-row-dhk")).toHaveText("Sudah Unggah");
    await expect(classARow.getByTestId("archive-row-dhun")).toHaveText("Menunggu");
    await expect(classARow).toContainText("1/2");
    await expect(stats.getByTestId("archive-summary-total")).toHaveText("2");
    await expect(stats.getByTestId("archive-summary-incomplete")).toHaveText("2");

    await page.goto(`/kelas/${fixture.classAId}/arsip`, { waitUntil: "networkidle" });

    const uploadPattern = `**/api/classes/${fixture.classAId}/archives`;
    let failNextUpload = true;

    await page.route(uploadPattern, async (route) => {
      if (route.request().method() !== "POST" || !failNextUpload) {
        await route.continue();

        return;
      }

      failNextUpload = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          error: {
            code: "STORAGE_UNAVAILABLE",
            message: "Penyimpanan arsip gagal. Mulai unggahan baru jika ingin mencoba lagi.",
          },
        }),
      });
    });

    await page.getByRole("button", { name: "Unggah dokumen" }).click();

    const retryDialog = page.getByRole("dialog", { name: "Unggah dokumen" });
    const retrySaveButton = retryDialog.getByRole("button", { name: "Simpan dokumen" });

    await retryDialog.getByLabel("Jenis dokumen", { exact: true }).selectOption("dhun");
    await retryDialog.getByLabel("Berkas dokumen arsip").setInputFiles({
      name: "DHUN_Cross_Feature.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(REAL_DHK_V1_PDF_BYTES),
    });
    await retrySaveButton.click();

    await expect(retryDialog.getByRole("alert")).toContainText(
      "Penyimpanan arsip gagal. Mulai unggahan baru jika ingin mencoba lagi.",
    );
    await expect(retryDialog.getByText("DHUN_Cross_Feature.pdf")).toBeVisible();
    await expect(retrySaveButton).toBeEnabled();
    await expect(retryDialog.getByRole("status")).toHaveCount(0);
    await expect(statusRegion.getByTestId("archive-status-dhun")).toHaveText("Menunggu");
    await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("1/2");
    await expect(historyTable.getByText("DHUN_Cross_Feature.pdf")).toHaveCount(0);
    await captureRecoveryState(page, "upload-failure-draft-preserved");

    const retryUploadResponse = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/classes/${fixture.classAId}/archives`) &&
        response.request().method() === "POST",
    );

    await retrySaveButton.click();

    expect((await retryUploadResponse).status()).toBe(201);
    await expect(retryDialog).toHaveCount(0);
    await expect(page.getByTestId("archive-upload-success")).toContainText(
      "Dokumen DHUN berhasil diunggah ke kelas ini.",
    );
    await expect(statusRegion.getByTestId("archive-status-dhun")).toHaveText("Sudah Unggah");
    await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("2/2");
    await page.unroute(uploadPattern);

    await page.goto(`/arsip/verifikasi?semesterId=${fixture.semesterId}`, {
      waitUntil: "networkidle",
    });
    await expect(classARow.getByTestId("archive-row-dhun")).toHaveText("Sudah Unggah");
    await expect(classARow).toContainText("2/2");
    await expect(stats.getByTestId("archive-summary-complete")).toHaveText("1");
    await expect(stats.getByTestId("archive-summary-incomplete")).toHaveText("1");

    const exportPattern = "**/api/archive/summary/export*";
    const exportButton = page.getByRole("button", { name: "Ekspor rekap CSV" });
    const downloadedFiles: string[] = [];

    page.on("download", (download) => downloadedFiles.push(download.suggestedFilename()));

    await page.route(exportPattern, (route) => route.abort(), { times: 1 });
    await exportButton.click();

    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "Rekap arsip belum dapat diekspor. Coba lagi.",
    );
    expect(downloadedFiles).toEqual([]);
    await expect(classARow).toContainText("2/2");
    await expect(stats.getByTestId("archive-summary-complete")).toHaveText("1");

    const retriedExport = page.waitForEvent("download");

    await expect(exportButton).toBeEnabled();
    await exportButton.click();

    const retriedCsv = await readDownloadedArchiveCsv(await retriedExport);

    expect(retriedCsv).toContain(EXPECTED_ARCHIVE_CSV_HEADER);
    expect(retriedCsv).toContain(fixture.classAName);
    expect(retriedCsv).toContain("Sudah Unggah,Sudah Unggah,100%");

    await page.goto(`/kelas/${fixture.classAId}/arsip`, { waitUntil: "networkidle" });

    const previewPattern = `**/api/classes/${fixture.classAId}/archives/*/preview`;
    let failNextPreview = true;

    await page.route(previewPattern, async (route) => {
      if (!failNextPreview) {
        await route.continue();

        return;
      }

      failNextPreview = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          error: {
            code: "DEPENDENCY_UNAVAILABLE",
            message: "Berkas arsip tidak dapat dibuka. Coba lagi.",
          },
        }),
      });
    });

    await page.getByRole("button", { name: "Pratinjau DHK_Cross_Feature.pdf" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("alert")).toContainText(
      "Berkas arsip tidak dapat dibuka. Coba lagi.",
    );
    await captureRecoveryState(page, "preview-failure");

    const retryPreviewResponse = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/classes/${fixture.classAId}/archives/`) &&
        response.url().includes("/preview"),
    );

    await dialog.getByRole("button", { name: "Coba lagi" }).click();
    expect((await retryPreviewResponse).status()).toBe(200);
    await expect(
      dialog.getByRole("img", { name: "Pratinjau PDF DHK_Cross_Feature.pdf, halaman 1" }),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Tutup", exact: true }).click();
    await page.unroute(previewPattern);

    await page.context().clearCookies();
    await page.goto(`/arsip/verifikasi?semesterId=${fixture.semesterId}`, {
      waitUntil: "networkidle",
    });
    await expect(page).toHaveURL(/\/login$/);

    const expiredExport = await page.request.get(
      `/api/archive/summary/export?semesterId=${fixture.semesterId}`,
    );

    expect(expiredExport.status()).toBe(401);
    await expect(expiredExport.json()).resolves.toMatchObject({
      error: { code: "UNAUTHENTICATED" },
    });
  } finally {
    await cleanupClassArchiveWiringFixture(environment, fixture, []);
  }
});
