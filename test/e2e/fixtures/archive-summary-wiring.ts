import { mkdir, readFile } from "node:fs/promises";
import { expect, type Download, type Locator, type Page } from "@playwright/test";
import {
  deleteTestArchiveObjects,
  listClassArchiveKeysInDb,
  type ArchiveTestEnvironment,
} from "./class-archive-storage-helpers";

export const EXPECTED_ARCHIVE_CSV_HEADER =
  "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan";

const jakartaTimestampFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

function formatExpectedJakartaTimestamp(timestamp: Date): string {
  return jakartaTimestampFormatter.format(timestamp);
}

export async function captureWorkspaceWiringState(page: Page, name: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S4-06-${name}.png`, fullPage: true });
}

export async function readDownloadedArchiveCsv(download: Download): Promise<string> {
  const filePath = await download.path();

  if (!filePath) {
    throw new Error("Expected downloaded archive CSV path to be available.");
  }

  return readFile(filePath, "utf8");
}

export async function downloadWorkspaceCsv(page: Page): Promise<string> {
  const exportButton = page.getByRole("button", { name: "Ekspor rekap CSV" });
  const downloadPromise = page.waitForEvent("download");

  await exportButton.click();

  const csvText = await readDownloadedArchiveCsv(await downloadPromise);
  await expect(exportButton).toBeEnabled();

  return csvText;
}

export async function applyWorkspaceFilters(
  page: Page,
  filters: { semesterId?: string; programId?: string },
): Promise<void> {
  const filterForm = page.getByRole("form", { name: "Penyaring arsip" });

  await filterForm.getByLabel("Filter semester").selectOption(filters.semesterId ?? "");
  await filterForm.getByLabel("Filter Program Studi").selectOption(filters.programId ?? "");
  await filterForm.getByRole("button", { name: "Terapkan filter" }).click();
  await page.waitForLoadState("networkidle");
}

export async function navigateToWorkspaceViaMenu(page: Page): Promise<void> {
  await page
    .getByRole("navigation", { name: "Navigasi Administrator" })
    .first()
    .getByRole("link", { name: "Arsip" })
    .click();
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(/\/arsip\/verifikasi$/);
}

export async function assertWorkspaceReadOnlyControls(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { name: "Arsip Digital" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Unggah|Hapus|Edit|Simpan/i })).toHaveCount(0);
  await expect(page.getByLabel("Berkas dokumen arsip")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ekspor rekap CSV" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Lihat riwayat" }).first()).toBeVisible();
}

export async function assertWorkspaceRowSummary(
  row: Locator,
  expected: {
    dhk: "Menunggu" | "Sudah Unggah";
    dhun: "Menunggu" | "Sudah Unggah";
    completeness: "0/2" | "1/2" | "2/2";
    lastChangedAt: Date | null;
  },
): Promise<void> {
  await expect(row.getByTestId("archive-row-dhk")).toHaveText(expected.dhk);
  await expect(row.getByTestId("archive-row-dhun")).toHaveText(expected.dhun);
  await expect(row).toContainText(expected.completeness);

  const lastChanged = row.getByTestId("archive-row-last-changed");

  if (expected.lastChangedAt) {
    await expect(lastChanged).toHaveText(formatExpectedJakartaTimestamp(expected.lastChangedAt));
    await expect(lastChanged.locator("time")).toHaveAttribute(
      "datetime",
      expected.lastChangedAt.toISOString(),
    );
  } else {
    await expect(lastChanged).toHaveText("—");
    await expect(lastChanged.locator("time")).toHaveCount(0);
  }
}

export async function assertWorkspaceStats(
  stats: Locator,
  expected: { total: string; complete: string; incomplete: string },
): Promise<void> {
  await expect(stats.getByTestId("archive-summary-total")).toHaveText(expected.total);
  await expect(stats.getByTestId("archive-summary-complete")).toHaveText(expected.complete);
  await expect(stats.getByTestId("archive-summary-incomplete")).toHaveText(expected.incomplete);
}

export async function openClassHistoryFromRow(row: Locator, page: Page, classId: string) {
  await row.getByRole("link", { name: "Lihat riwayat" }).click();
  await page.waitForURL(new RegExp(`/kelas/${classId}/arsip$`));
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { name: "Riwayat Arsip Kelas" })).toBeVisible();
}

export async function uploadClassArchiveOnDetail(
  page: Page,
  options: {
    kind: "dhk" | "dhun";
    fileName: string;
    mimeType: string;
    bytes: Uint8Array;
    expectedTotalEntries: number;
  },
): Promise<void> {
  await page.getByRole("button", { name: "Unggah dokumen" }).click();

  const uploadDialog = page.getByRole("dialog", { name: "Unggah dokumen" });

  await uploadDialog.getByLabel("Jenis dokumen", { exact: true }).selectOption(options.kind);
  await uploadDialog.getByLabel("Berkas dokumen arsip").setInputFiles({
    name: options.fileName,
    mimeType: options.mimeType,
    buffer: Buffer.from(options.bytes),
  });
  await uploadDialog.getByRole("button", { name: "Simpan dokumen" }).click();

  await expect(uploadDialog).toHaveCount(0);
  await expect(page.getByTestId("archive-upload-success")).toContainText(
    `Dokumen ${options.kind.toUpperCase()} berhasil diunggah ke kelas ini.`,
  );

  const historyTable = page.getByRole("table", { name: "Riwayat dokumen terunggah" });

  await expect(historyTable.locator("tbody tr")).toHaveCount(options.expectedTotalEntries);
  await expect(page.getByRole("button", { name: `Pratinjau ${options.fileName}` })).toBeVisible();
  await expect(page.getByRole("button", { name: `Hapus ${options.fileName}` })).toBeVisible();
}

export async function deleteClassArchiveOnDetail(
  page: Page,
  fileName: string,
  expectedKindLabel: "DHK" | "DHUN",
): Promise<void> {
  const historySection = page.getByRole("region", { name: "Riwayat dokumen terunggah" });

  await page.getByRole("button", { name: `Hapus ${fileName}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Hapus dokumen" }).click();

  await expect(historySection.getByRole("status")).toContainText(
    `Dokumen ${expectedKindLabel} (${fileName}) berhasil dihapus.`,
  );
}

export async function deleteUploadedObjectsForClasses(
  environment: ArchiveTestEnvironment,
  classIds: string[],
): Promise<void> {
  const objectKeys: string[] = [];

  for (const classId of classIds) {
    const entries = await listClassArchiveKeysInDb(environment, classId);

    for (const entry of entries) {
      objectKeys.push(entry.objectKey);
    }
  }

  if (objectKeys.length > 0) {
    await deleteTestArchiveObjects(environment, objectKeys);
  }
}
