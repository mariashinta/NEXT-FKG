import { expect, type Page } from "@playwright/test";
import {
  captureArchivePreviewDeleteState,
  readClassLastChangedAtInDb,
  REAL_JPEG_BYTES,
  REAL_PNG_BYTES,
  verifySeaweedFsObjectDeleted,
} from "./class-archive-preview-delete-helpers";
import {
  verifySeaweedFsArchiveObject,
  type ArchiveTestEnvironment,
} from "./class-archive-storage-helpers";
import type { ClassArchiveWiringFixture } from "./class-archive-wiring";

async function deleteEntryWithLostResponseRetry(page: Page, classId: string, fileName: string) {
  const actionPattern = `**/kelas/${classId}/arsip`;
  const interceptedBodies: string[] = [];

  await page.route(actionPattern, async (route) => {
    if (route.request().method() !== "POST" || !route.request().headers()["next-action"]) {
      await route.continue();

      return;
    }

    interceptedBodies.push(route.request().postData() ?? "");

    if (interceptedBodies.length === 1) {
      await route.fetch();
      await route.abort("failed");

      return;
    }

    await route.continue();
  });

  await page.getByRole("button", { name: `Hapus ${fileName}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Hapus dokumen" }).click();

  const historySection = page.getByRole("region", { name: "Riwayat dokumen terunggah" });
  await expect(historySection.getByRole("alert")).toContainText("Penghapusan berkas arsip gagal.");

  await page.getByRole("button", { name: `Hapus ${fileName}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Hapus dokumen" }).click();

  await page.unroute(actionPattern);
  expect(interceptedBodies.length).toBeGreaterThanOrEqual(2);
  expect(interceptedBodies[1]).toBe(interceptedBodies[0]);
}

async function verifyCancelAndDeleteFirstVersion(
  page: Page,
  environment: ArchiveTestEnvironment,
  classId: string,
  keys: { dhkV1Key: string; dhkV2Key: string; dhunKey: string },
): Promise<Date> {
  const statusRegion = page.getByRole("region", { name: "Status arsip kelas" });
  const historySection = page.getByRole("region", { name: "Riwayat dokumen terunggah" });
  const historyTable = historySection.getByRole("table", { name: "Riwayat dokumen terunggah" });

  await page.getByRole("button", { name: "Hapus DHK_v1.pdf" }).click();
  const cancelDialog = page.getByRole("dialog");
  await expect(cancelDialog).toContainText("DHK_v1.pdf");
  await cancelDialog.getByRole("button", { name: "Batal" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(historyTable.locator("tbody tr")).toHaveCount(3);

  const beforeFirstDelete = await readClassLastChangedAtInDb(environment, classId);

  await page.getByRole("button", { name: "Hapus DHK_v1.pdf" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Hapus dokumen" }).click();

  await expect(historySection.getByRole("status")).toContainText(
    "Dokumen DHK (DHK_v1.pdf) berhasil dihapus.",
  );
  await expect(historyTable.locator("tbody tr")).toHaveCount(2);
  await expect(historyTable).not.toContainText("DHK_v1.pdf");
  await expect(historyTable).toContainText("DHK_v2.jpg");
  await expect(historyTable).toContainText("DHUN_Scan.png");
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Sudah Unggah");
  await expect(statusRegion.getByTestId("archive-status-dhun")).toHaveText("Sudah Unggah");
  await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("2/2");

  const afterFirstDelete = await readClassLastChangedAtInDb(environment, classId);
  expect(afterFirstDelete.getTime()).toBeGreaterThan(beforeFirstDelete.getTime());

  await verifySeaweedFsObjectDeleted(environment, keys.dhkV1Key);
  await verifySeaweedFsArchiveObject(environment, keys.dhkV2Key, REAL_JPEG_BYTES);
  await verifySeaweedFsArchiveObject(environment, keys.dhunKey, REAL_PNG_BYTES);

  await page.reload({ waitUntil: "networkidle" });
  await expect(historyTable.locator("tbody tr")).toHaveCount(2);
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Sudah Unggah");

  return afterFirstDelete;
}

export async function verifyVersionAndFinalDeleteLifecycle(
  page: Page,
  environment: ArchiveTestEnvironment,
  fixture: ClassArchiveWiringFixture,
  keyByFileName: Map<string, string>,
): Promise<void> {
  const statusRegion = page.getByRole("region", { name: "Status arsip kelas" });
  const historySection = page.getByRole("region", { name: "Riwayat dokumen terunggah" });
  const historyTable = historySection.getByRole("table", { name: "Riwayat dokumen terunggah" });

  const dhkV1Key = keyByFileName.get("DHK_v1.pdf");
  const dhkV2Key = keyByFileName.get("DHK_v2.jpg");
  const dhunKey = keyByFileName.get("DHUN_Scan.png");

  if (!dhkV1Key || !dhkV2Key || !dhunKey) {
    throw new Error("Expected object keys for all uploaded archive versions.");
  }

  const afterFirstDelete = await verifyCancelAndDeleteFirstVersion(
    page,
    environment,
    fixture.classAId,
    { dhkV1Key, dhkV2Key, dhunKey },
  );

  await deleteEntryWithLostResponseRetry(page, fixture.classAId, "DHK_v2.jpg");

  await expect(historySection.getByRole("status")).toContainText(
    "Dokumen DHK (DHK_v2.jpg) berhasil dihapus.",
  );
  await expect(historyTable.locator("tbody tr")).toHaveCount(1);
  await expect(historyTable).not.toContainText("DHK_v2.jpg");
  await expect(historyTable).toContainText("DHUN_Scan.png");
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Menunggu");
  await expect(statusRegion.getByTestId("archive-status-dhun")).toHaveText("Sudah Unggah");
  await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("1/2");
  await captureArchivePreviewDeleteState(page, "last-dhk-deleted");

  const afterSecondDelete = await readClassLastChangedAtInDb(environment, fixture.classAId);
  expect(afterSecondDelete.getTime()).toBeGreaterThan(afterFirstDelete.getTime());
  await verifySeaweedFsObjectDeleted(environment, dhkV2Key);
  await verifySeaweedFsArchiveObject(environment, dhunKey, REAL_PNG_BYTES);

  await page.getByRole("button", { name: "Hapus DHUN_Scan.png" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Hapus dokumen" }).click();

  await expect(historySection.getByRole("status")).toContainText(
    "Dokumen DHUN (DHUN_Scan.png) berhasil dihapus.",
  );
  await expect(page.getByText("Belum ada dokumen arsip untuk kelas ini.")).toBeVisible();
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Menunggu");
  await expect(statusRegion.getByTestId("archive-status-dhun")).toHaveText("Menunggu");
  await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("0/2");
  await expect(statusRegion.getByTestId("archive-last-changed")).not.toContainText("—");
  await captureArchivePreviewDeleteState(page, "all-deleted-empty");

  const afterFinalDelete = await readClassLastChangedAtInDb(environment, fixture.classAId);
  expect(afterFinalDelete.getTime()).toBeGreaterThan(afterSecondDelete.getTime());
  await verifySeaweedFsObjectDeleted(environment, dhunKey);

  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("Belum ada dokumen arsip untuk kelas ini.")).toBeVisible();
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Menunggu");
  await expect(statusRegion.getByTestId("archive-status-dhun")).toHaveText("Menunggu");
  await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("0/2");
}
