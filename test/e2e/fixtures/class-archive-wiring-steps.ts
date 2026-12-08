import { mkdir } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import {
  VALID_PDF_V1_BYTES,
  seedPendingUploadFromMultipart,
  triggerAndWaitForPendingReconciliation,
  type ArchiveTestEnvironment,
} from "./class-archive-storage-helpers";
import type { ClassArchiveWiringFixture } from "./class-archive-wiring";

const MAX_PLUS_ONE_BYTES = 5_242_881;

export async function captureArchiveWiringState(page: Page, name: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S4-02-${name}.png`, fullPage: true });
}

export async function verifyGlobalArchiveMenuReadOnly(page: Page): Promise<void> {
  await page.goto("/arsip/verifikasi", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Verifikasi Arsip" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Unggah|Hapus|Edit|Simpan/i })).toHaveCount(0);
  await expect(page.getByLabel("Berkas dokumen arsip")).toHaveCount(0);
}

export async function verifyInitialAndInvalidFiles(page: Page, classId: string): Promise<void> {
  const statusRegion = page.getByRole("region", { name: "Status arsip kelas" });
  const uploadSection = page.getByRole("region", { name: "Unggah dokumen" });

  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Menunggu");
  await expect(statusRegion.getByTestId("archive-status-dhun")).toHaveText("Menunggu");
  await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("0/2");
  await expect(statusRegion.getByTestId("archive-last-changed")).toContainText("—");
  await expect(page.getByText("Belum ada dokumen arsip untuk kelas ini.")).toBeVisible();
  await captureArchiveWiringState(page, "initial-empty");

  const fileInput = uploadSection.getByLabel("Berkas dokumen arsip");
  const uploadButton = uploadSection.getByRole("button", { name: "Unggah dokumen" });

  await uploadSection.getByLabel("Jenis dokumen", { exact: true }).selectOption("dhk");
  await fileInput.setInputFiles({
    name: "catatan-salah.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("invalid plain text"),
  });
  await expect(uploadSection.getByRole("alert")).toContainText(/PDF, JPG, JPEG, atau PNG.*5 MB/);
  await expect(uploadButton).toBeDisabled();

  await fileInput.setInputFiles({
    name: "dhk-terlalu-besar.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(MAX_PLUS_ONE_BYTES, 0x25),
  });
  await expect(uploadSection.getByRole("alert")).toContainText("5 MB");
  await expect(uploadButton).toBeDisabled();
  await captureArchiveWiringState(page, "invalid-rejected");

  const spoofedDhkResponse = page.waitForResponse(
    (response) =>
      response.url().includes(`/api/classes/${classId}/archives`) &&
      response.request().method() === "POST",
  );

  await fileInput.setInputFiles({
    name: "spoofed.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("not-a-valid-pdf-signature"),
  });
  await expect(uploadButton).toBeEnabled();
  await uploadButton.click();

  expect((await spoofedDhkResponse).status()).toBe(415);
  await expect(uploadSection.getByRole("alert")).toContainText(
    /Isi berkas tidak sesuai format.*5 MB/,
  );

  await uploadSection.getByLabel("Jenis dokumen", { exact: true }).selectOption("dhun");

  const spoofedDhunResponse = page.waitForResponse(
    (response) =>
      response.url().includes(`/api/classes/${classId}/archives`) &&
      response.request().method() === "POST",
  );

  await fileInput.setInputFiles({
    name: "spoofed-dhun.png",
    mimeType: "image/png",
    buffer: Buffer.from("not-a-valid-png-signature"),
  });
  await uploadButton.click();

  expect((await spoofedDhunResponse).status()).toBe(415);
  await expect(uploadSection.getByRole("alert")).toContainText(
    /Isi berkas tidak sesuai format.*5 MB/,
  );
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Menunggu");
  await expect(statusRegion.getByTestId("archive-status-dhun")).toHaveText("Menunggu");
}

export async function verifyFirstFailureAndPendingRecovery(
  page: Page,
  environment: ArchiveTestEnvironment,
  administratorId: string,
  fixture: ClassArchiveWiringFixture,
  createdKeys: string[],
): Promise<void> {
  const endpointPattern = `**/api/classes/${fixture.classAId}/archives`;
  let interceptMode: "fail-503" | "pending-202" | "pass" = "fail-503";

  await page.route(endpointPattern, async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();

      return;
    }

    if (interceptMode === "fail-503") {
      interceptMode = "pending-202";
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

      return;
    }

    if (interceptMode === "pending-202") {
      interceptMode = "pass";

      const seeded = await seedPendingUploadFromMultipart(
        environment,
        administratorId,
        fixture.classAId,
        route.request().postDataBuffer(),
        route.request().headers()["content-type"],
        VALID_PDF_V1_BYTES,
      );

      createdKeys.push(seeded.objectKey);
      await route.fulfill({
        status: 202,
        contentType: "application/json",
        body: JSON.stringify({ data: { status: "pending", requestId: seeded.requestId } }),
      });

      return;
    }

    await route.continue();
  });

  const statusRegion = page.getByRole("region", { name: "Status arsip kelas" });
  const uploadSection = page.getByRole("region", { name: "Unggah dokumen" });
  const fileInput = uploadSection.getByLabel("Berkas dokumen arsip");
  const uploadButton = uploadSection.getByRole("button", { name: "Unggah dokumen" });

  await uploadSection.getByLabel("Jenis dokumen", { exact: true }).selectOption("dhk");
  await fileInput.setInputFiles({
    name: "DHK_Pertama.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(VALID_PDF_V1_BYTES),
  });
  await uploadButton.click();

  await expect(uploadSection.getByRole("alert")).toContainText("Penyimpanan arsip gagal.");
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Menunggu");
  await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("0/2");
  await expect(statusRegion.getByTestId("archive-last-changed")).toContainText("—");
  await expect(page.getByText("Belum ada dokumen arsip untuk kelas ini.")).toBeVisible();
  await captureArchiveWiringState(page, "first-failure");

  await uploadButton.click();

  const pendingBanner = uploadSection.getByRole("status");
  await expect(pendingBanner).toContainText(/menunggu konfirmasi penyimpanan/i);
  await expect(pendingBanner).toContainText("DHK_Pertama.pdf");
  const pendingText = (await pendingBanner.textContent()) ?? "";
  const requestIdMatch = pendingText.match(/ID operasi:\s*([0-9a-f-]{36})/i);

  if (!requestIdMatch?.[1]) {
    throw new Error(`Pending upload banner did not expose operation ID: ${pendingText}`);
  }

  const pendingRequestId = requestIdMatch[1].toLowerCase();
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Menunggu");
  await captureArchiveWiringState(page, "pending-state");

  await uploadSection.getByRole("button", { name: "Periksa status unggahan" }).click();
  await expect(uploadSection.getByRole("status")).toContainText(/masih dalam proses verifikasi/i);
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Menunggu");

  await triggerAndWaitForPendingReconciliation(environment, pendingRequestId);

  await uploadSection.getByRole("button", { name: "Periksa status unggahan" }).click();
  await expect(uploadSection.getByRole("status")).toContainText(
    "Dokumen DHK berhasil dikonfirmasi tersimpan.",
  );
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Sudah Unggah");
  await expect(statusRegion.getByTestId("archive-status-dhun")).toHaveText("Menunggu");
  await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("1/2");
  await expect(statusRegion.getByTestId("archive-last-changed")).not.toContainText("—");
  await expect(page.getByRole("table", { name: "Riwayat dokumen terunggah" })).toContainText(
    "DHK_Pertama.pdf",
  );
  await captureArchiveWiringState(page, "recovered-dhk");

  await page.unroute(endpointPattern);
}
