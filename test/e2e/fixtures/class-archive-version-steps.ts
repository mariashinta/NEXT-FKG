import { expect, type Page } from "@playwright/test";
import {
  CLASS_B_SEED_PDF_BYTES,
  VALID_JPEG_V2_BYTES,
  VALID_PDF_V1_BYTES,
  VALID_PNG_DHUN_BYTES,
  listClassArchiveKeysInDb,
  verifySeaweedFsArchiveObject,
  type ArchiveTestEnvironment,
} from "./class-archive-storage-helpers";
import type { ClassArchiveWiringFixture } from "./class-archive-wiring";
import { captureArchiveWiringState } from "./class-archive-wiring-steps";

export async function verifyVersionsDhunAndIsolation(
  page: Page,
  environment: ArchiveTestEnvironment,
  fixture: ClassArchiveWiringFixture,
  createdKeys: string[],
): Promise<void> {
  const statusRegion = page.getByRole("region", { name: "Status arsip kelas" });
  const uploadSection = page.getByRole("region", { name: "Unggah dokumen" });
  const fileInput = uploadSection.getByLabel("Berkas dokumen arsip");
  const uploadButton = uploadSection.getByRole("button", { name: "Unggah dokumen" });
  const endpointPattern = `**/api/classes/${fixture.classAId}/archives`;

  let failReuploadOnce = true;

  await page.route(endpointPattern, async (route) => {
    if (failReuploadOnce && route.request().method() === "POST") {
      failReuploadOnce = false;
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

    await route.continue();
  });

  await uploadSection.getByLabel("Jenis dokumen", { exact: true }).selectOption("dhk");
  await fileInput.setInputFiles({
    name: "DHK_Revisi_v2.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(VALID_JPEG_V2_BYTES),
  });
  await uploadButton.click();

  await expect(uploadSection.getByRole("alert")).toContainText("Penyimpanan arsip gagal.");
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Sudah Unggah");
  await expect(page.getByRole("table", { name: "Riwayat dokumen terunggah" })).toContainText(
    "DHK_Pertama.pdf",
  );

  await page.unroute(endpointPattern);

  const dhkV2ResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes(`/api/classes/${fixture.classAId}/archives`) &&
      response.request().method() === "POST",
  );

  await uploadButton.click();
  expect((await dhkV2ResponsePromise).status()).toBe(201);
  await expect(uploadSection.getByRole("status")).toContainText(
    "Dokumen DHK berhasil diunggah ke kelas ini.",
  );
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Sudah Unggah");
  await expect(statusRegion.getByTestId("archive-status-dhun")).toHaveText("Menunggu");
  await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("1/2");

  const dhunResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes(`/api/classes/${fixture.classAId}/archives`) &&
      response.request().method() === "POST",
  );

  await uploadSection.getByLabel("Jenis dokumen", { exact: true }).selectOption("dhun");
  await fileInput.setInputFiles({
    name: "DHUN_UAS.png",
    mimeType: "image/png",
    buffer: Buffer.from(VALID_PNG_DHUN_BYTES),
  });
  await uploadButton.click();
  expect((await dhunResponsePromise).status()).toBe(201);

  await expect(uploadSection.getByRole("status")).toContainText(
    "Dokumen DHUN berhasil diunggah ke kelas ini.",
  );
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Sudah Unggah");
  await expect(statusRegion.getByTestId("archive-status-dhun")).toHaveText("Sudah Unggah");
  await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("2/2");

  const historyTable = page.getByRole("table", { name: "Riwayat dokumen terunggah" });
  const rows = historyTable.locator("tbody tr");

  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText("DHUN_UAS.png");
  await expect(rows.nth(1)).toContainText("DHK_Revisi_v2.jpg");
  await expect(rows.nth(2)).toContainText("DHK_Pertama.pdf");
  await expect(historyTable).not.toContainText(fixture.classBSeedFileName);
  await captureArchiveWiringState(page, "final-multi-version");

  await page.reload({ waitUntil: "networkidle" });
  await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("2/2");
  await expect(historyTable.locator("tbody tr")).toHaveCount(3);
  await expect(historyTable.locator("tbody tr").nth(0)).toContainText("DHUN_UAS.png");
  await expect(historyTable.locator("tbody tr").nth(1)).toContainText("DHK_Revisi_v2.jpg");
  await expect(historyTable.locator("tbody tr").nth(2)).toContainText("DHK_Pertama.pdf");

  const storedKeys = await listClassArchiveKeysInDb(environment, fixture.classAId);
  expect(storedKeys.map((entry) => entry.fileName)).toEqual([
    "DHUN_UAS.png",
    "DHK_Revisi_v2.jpg",
    "DHK_Pertama.pdf",
  ]);

  for (const entry of storedKeys) {
    createdKeys.push(entry.objectKey);
  }

  const [dhunEntry, dhkV2Entry, dhkV1Entry] = storedKeys;

  if (!dhunEntry || !dhkV2Entry || !dhkV1Entry) {
    throw new Error("Expected three committed archive objects in PostgreSQL.");
  }

  await verifySeaweedFsArchiveObject(environment, dhunEntry.objectKey, VALID_PNG_DHUN_BYTES);
  await verifySeaweedFsArchiveObject(environment, dhkV2Entry.objectKey, VALID_JPEG_V2_BYTES);
  await verifySeaweedFsArchiveObject(environment, dhkV1Entry.objectKey, VALID_PDF_V1_BYTES);

  await page.goto(`/kelas/${fixture.classBId}/arsip`, { waitUntil: "networkidle" });
  const classBStatus = page.getByRole("region", { name: "Status arsip kelas" });
  await expect(classBStatus.getByTestId("archive-status-dhk")).toHaveText("Sudah Unggah");
  await expect(classBStatus.getByTestId("archive-status-dhun")).toHaveText("Menunggu");
  await expect(classBStatus.getByTestId("archive-completeness")).toHaveText("1/2");

  const classBTable = page.getByRole("table", { name: "Riwayat dokumen terunggah" });
  await expect(classBTable.locator("tbody tr")).toHaveCount(1);
  await expect(classBTable).toContainText(fixture.classBSeedFileName);
  await expect(classBTable).not.toContainText("DHK_Pertama.pdf");
  await expect(classBTable).not.toContainText("DHK_Revisi_v2.jpg");
  await expect(classBTable).not.toContainText("DHUN_UAS.png");
  await verifySeaweedFsArchiveObject(
    environment,
    fixture.classBSeedObjectKey,
    CLASS_B_SEED_PDF_BYTES,
  );
  await captureArchiveWiringState(page, "class-isolation");
}
