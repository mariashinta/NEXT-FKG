import { expect, type Page } from "@playwright/test";
import {
  captureArchivePreviewDeleteState,
  REAL_DHK_V1_PDF_BYTES,
  REAL_JPEG_BYTES,
  REAL_PNG_BYTES,
} from "./class-archive-preview-delete-helpers";
import {
  listClassArchiveKeysInDb,
  type ArchiveTestEnvironment,
} from "./class-archive-storage-helpers";
import type { ClassArchiveWiringFixture } from "./class-archive-wiring";
import { verifyRenderedPdfPageCanvas } from "./rendered-pdf-assertions";

export async function uploadThreeClassAArchiveVersions(
  page: Page,
  environment: ArchiveTestEnvironment,
  classId: string,
  createdKeys: string[],
): Promise<Map<string, string>> {
  const uploads: Array<{
    kind: "dhk" | "dhun";
    fileName: string;
    mimeType: string;
    bytes: Uint8Array;
  }> = [
    {
      kind: "dhk",
      fileName: "DHK_v1.pdf",
      mimeType: "application/pdf",
      bytes: REAL_DHK_V1_PDF_BYTES,
    },
    { kind: "dhk", fileName: "DHK_v2.jpg", mimeType: "image/jpeg", bytes: REAL_JPEG_BYTES },
    { kind: "dhun", fileName: "DHUN_Scan.png", mimeType: "image/png", bytes: REAL_PNG_BYTES },
  ];

  for (const item of uploads) {
    await page.getByRole("button", { name: "Unggah dokumen" }).click();

    const uploadDialog = page.getByRole("dialog", { name: "Unggah dokumen" });

    const responsePromise = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/classes/${classId}/archives`) &&
        response.request().method() === "POST",
    );

    await uploadDialog.getByLabel("Jenis dokumen", { exact: true }).selectOption(item.kind);
    await uploadDialog.getByLabel("Berkas dokumen arsip").setInputFiles({
      name: item.fileName,
      mimeType: item.mimeType,
      buffer: Buffer.from(item.bytes),
    });
    await uploadDialog.getByRole("button", { name: "Simpan dokumen" }).click();
    expect((await responsePromise).status()).toBe(201);
    await expect(uploadDialog).toHaveCount(0);
  }

  const stored = await listClassArchiveKeysInDb(environment, classId);
  const keyByFileName = new Map(stored.map((row) => [row.fileName, row.objectKey]));

  for (const row of stored) {
    createdKeys.push(row.objectKey);
  }

  expect(stored.map((row) => row.fileName)).toEqual(["DHUN_Scan.png", "DHK_v2.jpg", "DHK_v1.pdf"]);

  return keyByFileName;
}

async function verifyPdfPreviewWithRetry(page: Page, classId: string): Promise<void> {
  const previewPattern = `**/api/classes/${classId}/archives/*/preview`;
  let failPreviewOnce = true;

  await page.route(previewPattern, async (route) => {
    if (failPreviewOnce && route.request().method() === "GET") {
      failPreviewOnce = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          error: {
            code: "STORAGE_UNAVAILABLE",
            message: "Berkas arsip tidak dapat dibuka. Coba lagi.",
          },
        }),
      });

      return;
    }

    await route.continue();
  });

  const pageErrors: string[] = [];

  const collectPageError = (error: Error) => {
    pageErrors.push(error.message);
  };

  page.on("pageerror", collectPageError);

  try {
    await page.getByRole("button", { name: "Pratinjau DHK_v1.pdf" }).click();

    const pdfDialog = page.getByRole("dialog");
    await expect(pdfDialog.getByRole("alert")).toContainText("Berkas arsip tidak dapat dibuka.");
    await captureArchivePreviewDeleteState(page, "preview-error");

    const pdfResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/classes/${classId}/archives/`) &&
        response.url().endsWith("/preview"),
    );

    await pdfDialog.getByRole("button", { name: "Coba lagi" }).click();
    const pdfResponse = await pdfResponsePromise;
    await page.unroute(previewPattern);

    expect(pdfResponse.status()).toBe(200);
    expect(pdfResponse.headers()["content-type"]).toBe("application/pdf");
    expect(pdfResponse.headers()["cache-control"]).toContain("no-store");
    expect(pdfResponse.headers()["x-content-type-options"]).toBe("nosniff");
    expect(pdfResponse.headers()["content-disposition"]).toMatch(/^inline;/);

    const pdfPage = pdfDialog.getByRole("img", { name: "Pratinjau PDF DHK_v1.pdf, halaman 1" });
    await verifyRenderedPdfPageCanvas(pdfPage);
    expect(pageErrors).toEqual([]);

    await captureArchivePreviewDeleteState(page, "preview-pdf");
    await pdfDialog.getByRole("button", { name: "Tutup", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  } finally {
    page.off("pageerror", collectPageError);
  }
}

export async function verifyPreviewPdfImageAndFailures(
  page: Page,
  fixture: ClassArchiveWiringFixture,
): Promise<void> {
  const table = page.getByRole("table", { name: "Riwayat dokumen terunggah" });

  for (const fileName of ["DHUN_Scan.png", "DHK_v2.jpg", "DHK_v1.pdf"]) {
    await expect(table.getByRole("button", { name: `Pratinjau ${fileName}` })).toBeEnabled();
    await expect(table.getByRole("button", { name: `Hapus ${fileName}` })).toBeEnabled();
  }

  await verifyPdfPreviewWithRetry(page, fixture.classAId);

  for (const imageCase of [
    { fileName: "DHK_v2.jpg", mimeType: "image/jpeg", screenshot: "preview-jpeg" },
    { fileName: "DHUN_Scan.png", mimeType: "image/png", screenshot: "preview-png" },
  ]) {
    const imageResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/classes/${fixture.classAId}/archives/`) &&
        response.url().endsWith("/preview"),
    );

    await page.getByRole("button", { name: `Pratinjau ${imageCase.fileName}` }).click();
    const imageResponse = await imageResponsePromise;

    expect(imageResponse.status()).toBe(200);
    expect(imageResponse.headers()["content-type"]).toBe(imageCase.mimeType);
    expect(imageResponse.headers()["cache-control"]).toContain("no-store");
    expect(imageResponse.headers()["x-content-type-options"]).toBe("nosniff");

    const imageDialog = page.getByRole("dialog");

    const previewImage = imageDialog.getByRole("img", {
      name: `Pratinjau gambar ${imageCase.fileName}`,
    });

    await expect(previewImage).toBeVisible();
    await expect(previewImage).toHaveAttribute("src", /^blob:/);
    await expect
      .poll(async () =>
        previewImage.evaluate(
          (element) =>
            element instanceof HTMLImageElement && element.complete && element.naturalWidth === 16,
        ),
      )
      .toBe(true);

    await captureArchivePreviewDeleteState(page, imageCase.screenshot);
    await imageDialog.getByRole("button", { name: "Tutup", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }

  const crossClassResponse = await page.request.get(
    `/api/classes/${fixture.classAId}/archives/${fixture.classBSeedArchiveId}/preview`,
  );

  expect(crossClassResponse.status()).toBe(404);
  await expect(crossClassResponse.json()).resolves.toMatchObject({
    error: { code: "NOT_FOUND" },
  });
}
