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

export async function uploadThreeClassAArchiveVersions(
  page: Page,
  environment: ArchiveTestEnvironment,
  classId: string,
  createdKeys: string[],
): Promise<Map<string, string>> {
  const uploadSection = page.getByRole("region", { name: "Unggah dokumen" });
  const fileInput = uploadSection.getByLabel("Berkas dokumen arsip");
  const uploadButton = uploadSection.getByRole("button", { name: "Unggah dokumen" });
  const kindSelect = uploadSection.getByLabel("Jenis dokumen", { exact: true });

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
    const responsePromise = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/classes/${classId}/archives`) &&
        response.request().method() === "POST",
    );

    await kindSelect.selectOption(item.kind);
    await fileInput.setInputFiles({
      name: item.fileName,
      mimeType: item.mimeType,
      buffer: Buffer.from(item.bytes),
    });
    await uploadButton.click();
    expect((await responsePromise).status()).toBe(201);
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

  const pdfFrame = pdfDialog.getByTitle("Pratinjau PDF DHK_v1.pdf");
  await expect(pdfFrame).toBeVisible();
  await expect(pdfFrame).toHaveAttribute("src", /^blob:/);
  await pdfFrame.evaluate(
    (element) =>
      new Promise<void>((resolve) => {
        if (!(element instanceof HTMLIFrameElement)) {
          resolve();

          return;
        }

        if (element.contentDocument?.readyState === "complete") {
          setTimeout(resolve, 300);

          return;
        }

        element.addEventListener("load", () => setTimeout(resolve, 300), { once: true });
        setTimeout(resolve, 1_500);
      }),
  );
  await captureArchivePreviewDeleteState(page, "preview-pdf");
  await pdfDialog.getByRole("button", { name: "Tutup", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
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
