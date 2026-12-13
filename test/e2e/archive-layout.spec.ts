import { expect, test, type Page } from "@playwright/test";
import {
  readDownloadedArchiveCsv,
  EXPECTED_ARCHIVE_CSV_HEADER,
} from "./fixtures/archive-summary-wiring";
import {
  cleanupArchiveSummaryWorkspaceFixture,
  createArchiveSummaryWorkspaceFixture,
  seedArchiveSummaryWorkspaceFixture,
} from "./fixtures/archive-summary-workspace";
import {
  REAL_DHK_V1_PDF_BYTES,
  readClassLastChangedAtInDb,
} from "./fixtures/class-archive-preview-delete-helpers";
import {
  deleteTestArchiveObjects,
  listClassArchiveKeysInDb,
  readArchiveTestEnvironment,
  type ArchiveTestEnvironment,
} from "./fixtures/class-archive-storage-helpers";
import { signInAsQaAdmin } from "./fixtures/qa-admin";
import { verifyRenderedPdfPageCanvas } from "./fixtures/rendered-pdf-assertions";
import { captureScreenshot, expectNoPageOverflow } from "./fixtures/screenshot-capture";

async function verifyGlobalArchiveViewportsAndFilters(
  page: Page,
  fixture: ReturnType<typeof createArchiveSummaryWorkspaceFixture>,
): Promise<void> {
  for (const width of [1440, 900, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/arsip/verifikasi?semesterId=${fixture.semesterGanjilId}`, {
      waitUntil: "domcontentloaded",
    });
    await page.waitForLoadState("networkidle");

    await expectNoPageOverflow(page);
    await expect(page.getByRole("heading", { name: "Arsip Digital" })).toBeVisible();
    await expect(page.getByTestId("archive-summary-total")).toHaveText("2");
    await expect(page.getByTestId("archive-summary-complete")).toHaveText("1");
    await expect(page.getByTestId("archive-summary-incomplete")).toHaveText("1");
    await captureScreenshot(page, `arsip-global-${width}`);
  }

  const filterForm = page.getByRole("form", { name: "Penyaring arsip" });
  const searchInput = filterForm.getByRole("searchbox", { name: "Cari kelas atau mata kuliah" });

  await searchInput.focus();
  await expect(searchInput).toBeFocused();
  await captureScreenshot(page, "arsip-global-focus-390");

  await searchInput.fill(fixture.completeClassName);
  await filterForm.getByLabel("Filter status arsip").selectOption("complete");
  await filterForm.getByRole("button", { name: "Terapkan filter" }).click();
  await page.waitForLoadState("networkidle");

  await expect(page.getByTestId("archive-summary-total")).toHaveText("1");
  await expect(
    page.getByRole("row", { name: new RegExp(fixture.completeClassName) }),
  ).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(fixture.pendingClassName) })).toHaveCount(
    0,
  );

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ekspor rekap CSV" }).click();
  const csv = await readDownloadedArchiveCsv(await downloadPromise);

  expect(csv).toContain(EXPECTED_ARCHIVE_CSV_HEADER);
  expect(csv).toContain(fixture.completeClassName);
  expect(csv).not.toContain(fixture.pendingClassName);

  await searchInput.fill("tidak-ada-kelas");
  await filterForm.getByRole("button", { name: "Terapkan filter" }).click();
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Tidak ada kelas yang cocok dengan filter.")).toBeVisible();
  await captureScreenshot(page, "arsip-global-empty-390");

  await filterForm.getByRole("link", { name: "Hapus pencarian dan status" }).click();
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("archive-summary-total")).toHaveText("2");
}

async function verifyClassArchiveDialogsAndStates(
  page: Page,
  environment: ArchiveTestEnvironment,
  classId: string,
): Promise<void> {
  for (const width of [1440, 900, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/kelas/${classId}/arsip`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");

    await expectNoPageOverflow(page);
    await expect(page.getByRole("heading", { name: "Riwayat Arsip Kelas" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ubah informasi" })).toBeVisible();
    await expect(
      page
        .getByRole("navigation", { name: "Navigasi detail kelas" })
        .getByRole("link", { name: "Arsip Digital" }),
    ).toHaveAttribute("aria-current", "page");
    await captureScreenshot(page, `arsip-kelas-empty-${width}`);
  }

  const uploadTrigger = page.getByRole("button", { name: "Unggah dokumen" });

  await uploadTrigger.focus();
  await expect(uploadTrigger).toBeFocused();
  await captureScreenshot(page, "arsip-kelas-focus-390");

  await uploadTrigger.click();
  const uploadDialog = page.getByRole("dialog", { name: "Unggah dokumen" });

  await expect(uploadDialog).toBeVisible();
  await uploadDialog.getByLabel("Jenis dokumen", { exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(uploadDialog.getByLabel("Berkas dokumen arsip")).toBeFocused();

  const pickerOutline = await uploadDialog
    .locator('label[for="archive-upload-file"]')
    .evaluate((element) => {
      const style = getComputedStyle(element);

      return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) };
    });

  expect(pickerOutline.style).not.toBe("none");
  expect(pickerOutline.width).toBeGreaterThanOrEqual(2);
  await captureScreenshot(page, "arsip-kelas-upload-dialog-390");
  await page.keyboard.press("Escape");
  await expect(uploadDialog).toHaveCount(0);
  await expect(uploadTrigger).toBeFocused();

  await page.setViewportSize({ width: 1440, height: 900 });
  await uploadTrigger.click();
  await captureScreenshot(page, "arsip-kelas-upload-dialog-1440");

  await uploadDialog.getByLabel("Jenis dokumen", { exact: true }).selectOption("dhk");
  await uploadDialog.getByLabel("Berkas dokumen arsip").setInputFiles({
    name: "DHK_Layout_Check.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(REAL_DHK_V1_PDF_BYTES),
  });
  await uploadDialog.getByRole("button", { name: "Simpan dokumen" }).click();

  await expect(uploadDialog).toHaveCount(0);
  await expect(page.getByTestId("archive-status-dhk")).toHaveText("Sudah Unggah");
  await expect(page.getByTestId("archive-completeness")).toHaveText("1/2");
  await captureScreenshot(page, "arsip-kelas-1440");

  for (const width of [900, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoPageOverflow(page);
    await captureScreenshot(page, `arsip-kelas-${width}`);
  }

  await page.getByLabel("Filter jenis dokumen").selectOption("dhun");
  await expect(page.getByText("Belum ada dokumen DHUN untuk kelas ini.")).toBeVisible();
  await page.getByLabel("Filter jenis dokumen").selectOption("semua");

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Pratinjau DHK_Layout_Check.pdf" }).click();
  const previewDialog = page.getByRole("dialog");
  await verifyRenderedPdfPageCanvas(
    previewDialog.getByRole("img", { name: "Pratinjau PDF DHK_Layout_Check.pdf, halaman 1" }),
  );
  await captureScreenshot(page, "arsip-kelas-preview-1440");
  await previewDialog.getByRole("button", { name: "Tutup", exact: true }).click();

  await page.setViewportSize({ width: 390, height: 900 });
  await page.getByRole("button", { name: "Hapus DHK_Layout_Check.pdf" }).click();
  const deleteDialog = page.getByRole("dialog");
  await expect(deleteDialog).toContainText("DHK_Layout_Check.pdf");
  await captureScreenshot(page, "arsip-kelas-delete-390");
  await deleteDialog.getByRole("button", { name: "Hapus dokumen" }).click();

  await expect(page.getByText("Belum ada dokumen arsip untuk kelas ini.")).toBeVisible();
  await expect(page.getByTestId("archive-status-dhk")).toHaveText("Menunggu");
  await expect(page.getByTestId("archive-completeness")).toHaveText("0/2");
  expect(await readClassLastChangedAtInDb(environment, classId)).toBeTruthy();
}

test("AC-UI-001.11 aligns global Arsip and class Arsip Digital tab with mockup across 1440, 900, and 390 px", async ({
  page,
}) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const environment = readArchiveTestEnvironment();
  const fixture = createArchiveSummaryWorkspaceFixture();

  await seedArchiveSummaryWorkspaceFixture(environment, session.user.id, fixture);

  try {
    await verifyGlobalArchiveViewportsAndFilters(page, fixture);
    await verifyClassArchiveDialogsAndStates(page, environment, fixture.pendingClassId);
  } finally {
    const keys = await listClassArchiveKeysInDb(environment, fixture.pendingClassId);

    if (keys.length > 0) {
      await deleteTestArchiveObjects(
        environment,
        keys.map((entry) => entry.objectKey),
      );
    }

    await cleanupArchiveSummaryWorkspaceFixture(environment, fixture);
  }
});
