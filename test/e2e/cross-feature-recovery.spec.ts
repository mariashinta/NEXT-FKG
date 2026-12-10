import { mkdir } from "node:fs/promises";
import { createClient, type Session } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import {
  cleanupClassArchiveWiringFixture,
  createClassArchiveWiringFixture,
  seedClassArchiveWiringFixture,
} from "./fixtures/class-archive-wiring";
import { REAL_DHK_V1_PDF_BYTES } from "./fixtures/class-archive-preview-delete-helpers";
import { readArchiveTestEnvironment } from "./fixtures/class-archive-storage-helpers";
import { qaAdminEnvironment } from "./fixtures/qa-admin";

async function captureRecoveryState(page: Page, name: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S5-03-${name}.png`, fullPage: true });
}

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

  await seedClassArchiveWiringFixture(environment, session.user.id, fixture);

  try {
    const administratorNav = page.locator('nav[aria-label="Navigasi Administrator"]:visible');

    await administratorNav.getByRole("link", { name: "Arsip" }).click();
    await expect(page).toHaveURL(/\/arsip\/verifikasi$/);

    const seededRow = page.getByRole("row", { name: new RegExp(fixture.classBName) });

    await expect(seededRow.getByTestId("archive-row-dhk")).toHaveText("Sudah Unggah");
    await expect(seededRow.getByTestId("archive-row-dhun")).toHaveText("Menunggu");
    await captureRecoveryState(page, "arsip-initial");

    await administratorNav.getByRole("link", { name: "Kelas" }).click();
    await expect(page).toHaveURL(/\/kelas$/);

    await page.goto(`/kelas/${fixture.classAId}`, { waitUntil: "networkidle" });
    await page
      .getByRole("navigation", { name: "Navigasi detail kelas" })
      .getByRole("link", { name: "Arsip Digital" })
      .click();
    await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classAId}/arsip$`));

    const statusRegion = page.getByRole("region", { name: "Status arsip kelas" });
    const uploadSection = page.getByRole("region", { name: "Unggah dokumen" });
    const fileInput = uploadSection.getByLabel("Berkas dokumen arsip");
    const uploadButton = uploadSection.getByRole("button", { name: "Unggah dokumen" });
    const historyTable = page.getByRole("table", { name: "Riwayat dokumen terunggah" });

    await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Menunggu");
    await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("0/2");

    await uploadSection.getByLabel("Jenis dokumen", { exact: true }).selectOption("dhk");
    await fileInput.setInputFiles({
      name: "catatan-invalid.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("plain text is not an archive scan"),
    });
    await expect(uploadSection.getByRole("alert")).toContainText(/PDF, JPG, JPEG, atau PNG/);
    await expect(uploadButton).toBeDisabled();
    await expect(uploadSection.getByRole("status")).toHaveCount(0);
    await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Menunggu");

    const firstUploadResponse = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/classes/${fixture.classAId}/archives`) &&
        response.request().method() === "POST",
    );

    await fileInput.setInputFiles({
      name: "DHK_Cross_Feature.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(REAL_DHK_V1_PDF_BYTES),
    });
    await expect(uploadButton).toBeEnabled();
    await uploadButton.click();

    expect((await firstUploadResponse).status()).toBe(201);
    await expect(uploadSection.getByRole("status")).toContainText(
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
    const classARow = page.getByRole("row", { name: new RegExp(fixture.classAName) });

    await expect(classARow.getByTestId("archive-row-dhk")).toHaveText("Sudah Unggah");
    await expect(classARow.getByTestId("archive-row-dhun")).toHaveText("Menunggu");
    await expect(classARow).toContainText("1/2");
    await expect(stats.getByTestId("archive-summary-total")).toHaveText("2");
    await expect(stats.getByTestId("archive-summary-dhk")).toHaveText("2");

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

    await uploadSection.getByLabel("Jenis dokumen", { exact: true }).selectOption("dhun");
    await fileInput.setInputFiles({
      name: "DHUN_Cross_Feature.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(REAL_DHK_V1_PDF_BYTES),
    });
    await uploadButton.click();

    await expect(uploadSection.getByRole("alert")).toContainText(
      "Penyimpanan arsip gagal. Mulai unggahan baru jika ingin mencoba lagi.",
    );
    await expect(uploadSection.getByText("DHUN_Cross_Feature.pdf")).toBeVisible();
    await expect(uploadButton).toBeEnabled();
    await expect(uploadSection.getByRole("status")).toHaveCount(0);
    await expect(statusRegion.getByTestId("archive-status-dhun")).toHaveText("Menunggu");
    await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("1/2");
    await expect(historyTable.getByText("DHUN_Cross_Feature.pdf")).toHaveCount(0);
    await captureRecoveryState(page, "upload-failure-draft-preserved");

    const retryUploadResponse = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/classes/${fixture.classAId}/archives`) &&
        response.request().method() === "POST",
    );

    await uploadButton.click();

    expect((await retryUploadResponse).status()).toBe(201);
    await expect(uploadSection.getByRole("status")).toContainText(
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
    await expect(stats.getByTestId("archive-summary-dhun")).toHaveText("1");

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
