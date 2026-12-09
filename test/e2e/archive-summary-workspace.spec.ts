import { mkdir, readFile } from "node:fs/promises";
import { expect, test, type Download, type Page } from "@playwright/test";
import {
  cleanupArchiveSummaryWorkspaceFixture,
  createArchiveSummaryWorkspaceFixture,
  seedArchiveSummaryWorkspaceFixture,
  type ArchiveSummaryWorkspaceFixture,
} from "./fixtures/archive-summary-workspace";
import { readArchiveTestEnvironment } from "./fixtures/class-archive-storage-helpers";
import { signInAsQaAdmin } from "./fixtures/qa-admin";

async function captureSummaryState(page: Page, name: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S4-05-${name}.png`, fullPage: true });
}

async function readDownloadedCsv(download: Download): Promise<string> {
  const filePath = await download.path();

  if (!filePath) throw new Error("Expected downloaded CSV path to be available.");

  return readFile(filePath, "utf8");
}

async function verifyPopulatedTableAndReadOnly(
  page: Page,
  fixture: ArchiveSummaryWorkspaceFixture,
  startYear: number,
): Promise<void> {
  await expect(page.getByRole("heading", { name: "Verifikasi Arsip" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Unggah|Hapus|Edit|Simpan/i })).toHaveCount(0);
  await expect(page.getByLabel("Berkas dokumen arsip")).toHaveCount(0);

  const table = page.getByRole("table", { name: "Rekap kelengkapan arsip" });
  const headers = table.getByRole("columnheader");

  await expect(headers).toHaveText([
    "Semester",
    "Kelas",
    "Mata Kuliah",
    "Program Studi",
    "DHK",
    "DHUN",
    "Kelengkapan",
    "Pembaruan Terakhir",
    "Riwayat",
  ]);

  const completeRow = table.getByRole("row", { name: new RegExp(fixture.completeClassName) });

  await expect(completeRow).toContainText(`Ganjil ${startYear}/${startYear + 1}`);
  await expect(completeRow).toContainText(`MKS2-${fixture.suffix} — MK Rekap S2 ${fixture.suffix}`);
  await expect(completeRow).toContainText(
    `ARS2-${fixture.suffix} — Prodi S2 Rekap ${fixture.suffix}`,
  );
  await expect(completeRow.getByTestId("archive-row-dhk")).toHaveText("Sudah Unggah");
  await expect(completeRow.getByTestId("archive-row-dhun")).toHaveText("Sudah Unggah");
  await expect(completeRow).toContainText("2/2");
  await expect(completeRow.getByTestId("archive-row-last-changed")).toHaveText(
    "09 Des 2026, 11.30",
  );

  const partialRow = table.getByRole("row", { name: new RegExp(fixture.partialClassName) });

  await expect(partialRow.getByTestId("archive-row-dhk")).toHaveText("Sudah Unggah");
  await expect(partialRow.getByTestId("archive-row-dhun")).toHaveText("Menunggu");
  await expect(partialRow).toContainText("1/2");
  await expect(partialRow.getByTestId("archive-row-last-changed")).toHaveText("08 Des 2026, 17.15");

  const pendingRow = table.getByRole("row", { name: new RegExp(fixture.pendingClassName) });

  await expect(pendingRow.getByTestId("archive-row-dhk")).toHaveText("Menunggu");
  await expect(pendingRow.getByTestId("archive-row-dhun")).toHaveText("Menunggu");
  await expect(pendingRow).toContainText("0/2");
  await expect(pendingRow.getByTestId("archive-row-last-changed")).toHaveText("—");
}

async function verifyFiltersEmptyExportAndHistoryLink(
  page: Page,
  fixture: ArchiveSummaryWorkspaceFixture,
): Promise<void> {
  const filterForm = page.getByRole("form", { name: "Penyaring arsip" });

  await filterForm.getByLabel("Filter semester").selectOption(fixture.semesterGanjilId);
  await filterForm.getByLabel("Filter Program Studi").selectOption(fixture.programS2Id);
  await filterForm.getByRole("button", { name: "Terapkan filter" }).click();
  await page.waitForLoadState("networkidle");

  await expect(page).toHaveURL(new RegExp(`semesterId=${fixture.semesterGanjilId}`));
  await expect(page).toHaveURL(new RegExp(`programId=${fixture.programS2Id}`));

  const stats = page.getByRole("region", { name: "Ringkasan kelengkapan arsip" });

  await expect(stats.getByTestId("archive-summary-total")).toHaveText("1");
  await expect(stats.getByTestId("archive-summary-complete")).toHaveText("1");
  await expect(stats.getByTestId("archive-summary-dhk")).toHaveText("1");
  await expect(stats.getByTestId("archive-summary-dhun")).toHaveText("1");
  await captureSummaryState(page, "filtered");

  const scopedDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ekspor Rekap" }).click();
  const scopedCsv = await readDownloadedCsv(await scopedDownloadPromise);

  expect(scopedCsv).toContain("Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan");
  expect(scopedCsv).toContain(fixture.completeClassName);
  expect(scopedCsv).not.toContain(fixture.partialClassName);
  expect(scopedCsv).not.toContain(fixture.pendingClassName);

  await filterForm.getByLabel("Filter semester").selectOption(fixture.semesterGenapId);
  await filterForm.getByLabel("Filter Program Studi").selectOption(fixture.programS3Id);
  await filterForm.getByRole("button", { name: "Terapkan filter" }).click();
  await page.waitForLoadState("networkidle");

  await expect(page.getByText("Tidak ada kelas yang cocok dengan filter.")).toBeVisible();
  await expect(stats.getByTestId("archive-summary-total")).toHaveText("0");
  await expect(stats.getByTestId("archive-summary-complete")).toHaveText("0");
  await expect(stats.getByTestId("archive-summary-dhk")).toHaveText("0");
  await expect(stats.getByTestId("archive-summary-dhun")).toHaveText("0");
  await captureSummaryState(page, "empty-filter");

  const emptyDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ekspor Rekap" }).click();
  const emptyCsv = await readDownloadedCsv(await emptyDownloadPromise);

  expect(emptyCsv.trim()).toBe("Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan");

  await page.route("**/api/archive/summary/export*", async (route) => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: "DEPENDENCY_UNAVAILABLE", message: "Rekap arsip belum dapat diekspor." },
      }),
    });
  });

  await page.getByRole("button", { name: "Ekspor Rekap" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Rekap arsip belum dapat diekspor.",
  );
  await captureSummaryState(page, "export-error");
  await page.unroute("**/api/archive/summary/export*");

  await filterForm.getByRole("link", { name: "Reset filter" }).click();
  await page.waitForLoadState("networkidle");

  const pendingRow = page.getByRole("row", { name: new RegExp(fixture.pendingClassName) });
  await pendingRow.getByRole("link", { name: "Lihat riwayat" }).click();
  await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.pendingClassId}/arsip$`), {
    timeout: 15_000,
  });
  await expect(page.getByRole("heading", { name: "Riwayat Arsip Kelas" })).toBeVisible({
    timeout: 15_000,
  });
}

test("SEC-01 redirects unauthenticated Workspace archive access to login", async ({ page }) => {
  await page.goto("/arsip/verifikasi", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/login$/);
});

test("AC-AR-001.04 AC-AR-003.01 AC-AR-003.02 AC-AR-003.03 AC-AR-004.01 AC-AR-005.01 AC-AR-005.02 AC-AR-005.04 AC-AR-005.05 displays read-only archive summary, filters, export, and history links", async ({
  page,
}) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const environment = readArchiveTestEnvironment();
  const fixture = createArchiveSummaryWorkspaceFixture();

  const { startYear } = await seedArchiveSummaryWorkspaceFixture(
    environment,
    session.user.id,
    fixture,
  );

  try {
    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await page
      .getByRole("navigation", { name: "Navigasi Administrator" })
      .first()
      .getByRole("link", { name: "Arsip" })
      .click();
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/\/arsip\/verifikasi$/);
    await verifyPopulatedTableAndReadOnly(page, fixture, startYear);
    await captureSummaryState(page, "populated");

    await verifyFiltersEmptyExportAndHistoryLink(page, fixture);

    await page.goto("/arsip/verifikasi?semesterId=invalid-uuid", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("region", { name: "Daftar rekap arsip" }).getByRole("alert"),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Ekspor Rekap" })).toBeDisabled();
    await captureSummaryState(page, "invalid-filter");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/arsip/verifikasi?semesterId=${fixture.semesterGanjilId}`, {
      waitUntil: "networkidle",
    });
    await expect(page.getByRole("heading", { name: "Verifikasi Arsip" })).toBeVisible();
    await captureSummaryState(page, "mobile");
  } finally {
    await cleanupArchiveSummaryWorkspaceFixture(environment, fixture);
  }
});
