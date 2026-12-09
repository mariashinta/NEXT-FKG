import { expect, test } from "@playwright/test";
import {
  EXPECTED_ARCHIVE_CSV_HEADER,
  applyWorkspaceFilters,
  assertWorkspaceReadOnlyControls,
  assertWorkspaceRowSummary,
  assertWorkspaceStats,
  captureWorkspaceWiringState,
  deleteClassArchiveOnDetail,
  deleteUploadedObjectsForClasses,
  downloadWorkspaceCsv,
  formatExpectedJakartaTimestamp,
  navigateToWorkspaceViaMenu,
  openClassHistoryFromRow,
  uploadClassArchiveOnDetail,
} from "./fixtures/archive-summary-wiring";
import {
  cleanupArchiveSummaryWorkspaceFixture,
  createArchiveSummaryWorkspaceFixture,
  seedArchiveSummaryWorkspaceFixture,
} from "./fixtures/archive-summary-workspace";
import {
  REAL_DHK_V1_PDF_BYTES,
  REAL_JPEG_BYTES,
  REAL_PNG_BYTES,
  readClassLastChangedAtInDb,
} from "./fixtures/class-archive-preview-delete-helpers";
import { readArchiveTestEnvironment } from "./fixtures/class-archive-storage-helpers";
import { signInAsQaAdmin } from "./fixtures/qa-admin";

test("SEC-01 AC-AR-005.04 refuses expired-session Workspace CSV export without downloading", async ({
  page,
}) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const environment = readArchiveTestEnvironment();
  const fixture = createArchiveSummaryWorkspaceFixture();

  await seedArchiveSummaryWorkspaceFixture(environment, session.user.id, fixture);

  try {
    await page.goto(`/arsip/verifikasi?semesterId=${fixture.semesterGanjilId}`, {
      waitUntil: "networkidle",
    });

    await page.context().clearCookies();

    let downloadStarted = false;
    page.on("download", () => {
      downloadStarted = true;
    });

    const exportResponsePromise = page.waitForResponse((response) =>
      response.url().includes("/api/archive/summary/export"),
    );

    await page.getByRole("button", { name: "Ekspor Rekap" }).click();

    const exportResponse = await exportResponsePromise;
    expect(exportResponse.status()).toBe(401);
    expect(exportResponse.headers()["cache-control"]).toContain("no-store");

    await expect(page.getByRole("main").getByRole("alert")).toContainText(/Sesi/i);
    expect(downloadStarted).toBe(false);
    await captureWorkspaceWiringState(page, "expired-session-export");
  } finally {
    await cleanupArchiveSummaryWorkspaceFixture(environment, fixture);
  }
});

test("AC-AR-001.04 AC-AR-003.01 AC-AR-003.02 AC-AR-003.03 AC-AR-003.04 AC-AR-004.01 AC-AR-005.01 AC-AR-005.02 AC-AR-005.03 AC-AR-005.04 AC-AR-005.05 reflects class detail upload, re-upload, and delete mutations in Workspace summary and CSV export", async ({
  page,
}) => {
  test.setTimeout(180_000);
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
    await page.goto("/arsip/verifikasi", { waitUntil: "networkidle" });
    await assertWorkspaceReadOnlyControls(page);

    await applyWorkspaceFilters(page, {
      semesterId: fixture.semesterGenapId,
      programId: fixture.programS3Id,
    });

    const stats = page.getByRole("region", { name: "Ringkasan kelengkapan arsip" });
    await expect(page.getByText("Tidak ada kelas yang cocok dengan filter.")).toBeVisible();
    await assertWorkspaceStats(stats, { total: "0", complete: "0", dhk: "0", dhun: "0" });
    const emptyCsv = await downloadWorkspaceCsv(page);
    expect(emptyCsv.trim()).toBe(EXPECTED_ARCHIVE_CSV_HEADER);
    await captureWorkspaceWiringState(page, "empty-filter-and-header-csv");

    await applyWorkspaceFilters(page, {
      semesterId: fixture.semesterGanjilId,
      programId: fixture.programS3Id,
    });

    const pendingRow = page.getByRole("row", { name: new RegExp(fixture.pendingClassName) });
    await assertWorkspaceRowSummary(pendingRow, {
      dhk: "Menunggu",
      dhun: "Menunggu",
      completeness: "0/2",
      lastChangedText: "—",
    });
    await assertWorkspaceStats(stats, { total: "1", complete: "0", dhk: "0", dhun: "0" });

    const initialScopedCsv = await downloadWorkspaceCsv(page);
    expect(initialScopedCsv).toBe(
      [
        EXPECTED_ARCHIVE_CSV_HEADER,
        `Ganjil ${startYear}/${startYear + 1},Prodi S3 Rekap ${fixture.suffix},${fixture.pendingClassName},Menunggu,Menunggu,0%`,
        "",
      ].join("\n"),
    );

    await openClassHistoryFromRow(pendingRow, page, fixture.pendingClassId);
    await uploadClassArchiveOnDetail(page, {
      kind: "dhk",
      fileName: "DHK_v1.pdf",
      mimeType: "application/pdf",
      bytes: REAL_DHK_V1_PDF_BYTES,
      expectedTotalEntries: 1,
    });

    const afterFirstUploadDbTime = await readClassLastChangedAtInDb(
      environment,
      fixture.pendingClassId,
    );

    await page.goBack({ waitUntil: "networkidle" });
    await expect(page).toHaveURL(
      new RegExp(
        `/arsip/verifikasi\\?semesterId=${fixture.semesterGanjilId}&programId=${fixture.programS3Id}`,
      ),
    );
    await assertWorkspaceReadOnlyControls(page);
    await assertWorkspaceRowSummary(pendingRow, {
      dhk: "Sudah Unggah",
      dhun: "Menunggu",
      completeness: "1/2",
      lastChangedText: formatExpectedJakartaTimestamp(afterFirstUploadDbTime),
    });
    await assertWorkspaceStats(stats, { total: "1", complete: "0", dhk: "1", dhun: "0" });

    const afterFirstUploadCsv = await downloadWorkspaceCsv(page);
    expect(afterFirstUploadCsv).toBe(
      [
        EXPECTED_ARCHIVE_CSV_HEADER,
        `Ganjil ${startYear}/${startYear + 1},Prodi S3 Rekap ${fixture.suffix},${fixture.pendingClassName},Sudah Unggah,Menunggu,50%`,
        "",
      ].join("\n"),
    );
    await captureWorkspaceWiringState(page, "after-dhk-upload-back");

    await openClassHistoryFromRow(pendingRow, page, fixture.pendingClassId);
    await uploadClassArchiveOnDetail(page, {
      kind: "dhk",
      fileName: "DHK_v2.jpg",
      mimeType: "image/jpeg",
      bytes: REAL_JPEG_BYTES,
      expectedTotalEntries: 2,
    });
    await uploadClassArchiveOnDetail(page, {
      kind: "dhun",
      fileName: "DHUN_v1.png",
      mimeType: "image/png",
      bytes: REAL_PNG_BYTES,
      expectedTotalEntries: 3,
    });

    const afterCompleteDbTime = await readClassLastChangedAtInDb(
      environment,
      fixture.pendingClassId,
    );

    expect(afterCompleteDbTime.getTime()).toBeGreaterThan(afterFirstUploadDbTime.getTime());

    await navigateToWorkspaceViaMenu(page);
    await assertWorkspaceRowSummary(pendingRow, {
      dhk: "Sudah Unggah",
      dhun: "Sudah Unggah",
      completeness: "2/2",
      lastChangedText: formatExpectedJakartaTimestamp(afterCompleteDbTime),
    });

    await applyWorkspaceFilters(page, { semesterId: fixture.semesterGanjilId });
    await assertWorkspaceStats(stats, { total: "2", complete: "2", dhk: "2", dhun: "2" });

    const afterCompleteCsv = await downloadWorkspaceCsv(page);
    expect(afterCompleteCsv).toContain(
      `Ganjil ${startYear}/${startYear + 1},Prodi S3 Rekap ${fixture.suffix},${fixture.pendingClassName},Sudah Unggah,Sudah Unggah,100%`,
    );
    expect(afterCompleteCsv).toContain(
      `Ganjil ${startYear}/${startYear + 1},Prodi S2 Rekap ${fixture.suffix},${fixture.completeClassName},Sudah Unggah,Sudah Unggah,100%`,
    );
    expect(afterCompleteCsv).not.toContain(fixture.partialClassName);
    await captureWorkspaceWiringState(page, "after-reupload-and-dhun-complete");

    await openClassHistoryFromRow(pendingRow, page, fixture.pendingClassId);
    await deleteClassArchiveOnDetail(page, "DHK_v1.pdf", "DHK");

    const afterPartialDeleteDbTime = await readClassLastChangedAtInDb(
      environment,
      fixture.pendingClassId,
    );

    expect(afterPartialDeleteDbTime.getTime()).toBeGreaterThan(afterCompleteDbTime.getTime());

    await navigateToWorkspaceViaMenu(page);
    await applyWorkspaceFilters(page, {
      semesterId: fixture.semesterGanjilId,
      programId: fixture.programS3Id,
    });
    await assertWorkspaceRowSummary(pendingRow, {
      dhk: "Sudah Unggah",
      dhun: "Sudah Unggah",
      completeness: "2/2",
      lastChangedText: formatExpectedJakartaTimestamp(afterPartialDeleteDbTime),
    });

    await openClassHistoryFromRow(pendingRow, page, fixture.pendingClassId);
    await deleteClassArchiveOnDetail(page, "DHK_v2.jpg", "DHK");

    const afterFinalDeleteDbTime = await readClassLastChangedAtInDb(
      environment,
      fixture.pendingClassId,
    );

    expect(afterFinalDeleteDbTime.getTime()).toBeGreaterThan(afterPartialDeleteDbTime.getTime());

    await navigateToWorkspaceViaMenu(page);
    await applyWorkspaceFilters(page, {
      semesterId: fixture.semesterGanjilId,
      programId: fixture.programS3Id,
    });
    await assertWorkspaceRowSummary(pendingRow, {
      dhk: "Menunggu",
      dhun: "Sudah Unggah",
      completeness: "1/2",
      lastChangedText: formatExpectedJakartaTimestamp(afterFinalDeleteDbTime),
    });
    await assertWorkspaceStats(stats, { total: "1", complete: "0", dhk: "0", dhun: "1" });

    const afterDeleteCsv = await downloadWorkspaceCsv(page);
    expect(afterDeleteCsv).toBe(
      [
        EXPECTED_ARCHIVE_CSV_HEADER,
        `Ganjil ${startYear}/${startYear + 1},Prodi S3 Rekap ${fixture.suffix},${fixture.pendingClassName},Menunggu,Sudah Unggah,50%`,
        "",
      ].join("\n"),
    );
    await captureWorkspaceWiringState(page, "after-delete-reverts-dhk");
  } finally {
    await deleteUploadedObjectsForClasses(environment, [fixture.pendingClassId]);
    await cleanupArchiveSummaryWorkspaceFixture(environment, fixture);
  }
});
