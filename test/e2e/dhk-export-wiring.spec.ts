import { mkdir } from "node:fs/promises";
import { expect, test, type Download, type Page } from "@playwright/test";
import { assertDownloadedDhkPdf, assertDownloadedDhkXlsx } from "./fixtures/dhk-file-assertions";
import {
  cleanupDhkWiringFixture,
  clearDhkRosterInDb,
  createDhkWiringFixture,
  enrollDhkStudentInDb,
  seedDhkWiringFixture,
  updateDhkRosterAndPjmkInDb,
  type DhkWiringFixture,
} from "./fixtures/dhk-wiring";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

async function captureWiringState(page: Page, name: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S3-04-${name}.png`, fullPage: true });
}

async function downloadSelectedFormat(
  page: Page,
  classId: string,
  format: "pdf" | "xlsx",
): Promise<Download> {
  await page.getByLabel("Format ekspor").selectOption(format);

  const responsePromise = page.waitForResponse((response) =>
    response.url().includes(`/api/classes/${classId}/documents/dhk?format=${format}`),
  );

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh Dokumen" }).click();

  const [response, download] = await Promise.all([responsePromise, downloadPromise]);

  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");

  return download;
}

async function enrollFirstStudentAndReplacePjmkViaUi(
  page: Page,
  fixture: DhkWiringFixture,
): Promise<void> {
  const nav = page.getByRole("navigation", { name: "Navigasi detail kelas" });

  await nav.getByRole("link", { name: "Mahasiswa" }).click();
  await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/mahasiswa$`), {
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Tambah peserta" }).click();

  const dialog = page.getByRole("dialog", { name: "Pilih mahasiswa" });

  const firstStudentBox = dialog.getByRole("checkbox", {
    name: `${fixture.students.first.nim} — ${fixture.students.first.name}`,
  });

  await expect(firstStudentBox).toBeVisible({ timeout: 15_000 });
  await firstStudentBox.check();
  await dialog.getByRole("button", { name: "Simpan pilihan" }).click();
  await expect(page.getByText(/1 dari \d+ mahasiswa/)).toBeVisible();

  await nav.getByRole("link", { name: "Dosen" }).click();
  await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/dosen$`), {
    timeout: 20_000,
  });
  await page
    .getByRole("combobox", { name: "Pilih dosen PJMK" })
    .selectOption(fixture.lecturers.replacementPjmk.id);
  await page.getByRole("button", { name: "Simpan penugasan" }).click();

  const pjmkRegion = page.getByRole("region", {
    name: "Penanggung Jawab Mata Kuliah (PJMK)",
  });

  await expect(
    pjmkRegion.getByText(fixture.lecturers.replacementPjmk.name, { exact: true }),
  ).toBeVisible();

  await nav.getByRole("link", { name: "Daftar Hadir Kuliah" }).click();
  await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/dhk$`), {
    timeout: 20_000,
  });

  const document = page.getByRole("article", { name: "Isi dokumen DHK" });

  await expect(document).toContainText(fixture.students.first.name);
  await expect(document).toContainText(fixture.lecturers.replacementPjmk.name);
  await expect(page.getByLabel(/Filter (Kelas|Mata Kuliah|Semester)/i)).toHaveCount(0);
  await expect(page.getByText(/Ringkasan Berkas Ekspor/i)).toHaveCount(0);
  await captureWiringState(page, "preview-after-ui-mutation");
}

async function verifyLivePrintAndExportsAfterDbUpdate(
  page: Page,
  databaseUrl: string,
  administratorId: string,
  fixture: DhkWiringFixture,
): Promise<void> {
  await updateDhkRosterAndPjmkInDb(
    databaseUrl,
    administratorId,
    fixture.classId,
    fixture.students.second.id,
    fixture.lecturers.finalPjmk.id,
  );

  await page.evaluate(() => {
    window.print = () => {
      const article = document.querySelector('article[aria-label="Isi dokumen DHK"]');
      document.documentElement.setAttribute("data-printed-dhk", article?.textContent ?? "");
    };
  });

  await page.getByRole("button", { name: "Print" }).click();

  await expect
    .poll(() => page.locator("html").getAttribute("data-printed-dhk"))
    .toContain(fixture.lecturers.finalPjmk.name);

  const printedText = await page.locator("html").getAttribute("data-printed-dhk");

  expect(printedText).toContain(fixture.students.first.name);
  expect(printedText).toContain(fixture.students.second.name);
  expect(printedText).toContain(`NIP: ${fixture.lecturers.finalPjmk.nip}`);
  expect(printedText).not.toContain(fixture.lecturers.replacementPjmk.name);

  const expectedStudents = [fixture.students.first, fixture.students.second];

  const pdfDownload = await downloadSelectedFormat(page, fixture.classId, "pdf");
  expect(pdfDownload.suggestedFilename()).toMatch(/^DHK_.*\.pdf$/);

  await assertDownloadedDhkPdf(pdfDownload, {
    className: fixture.className,
    pjmkName: fixture.lecturers.finalPjmk.name,
    pjmkNip: fixture.lecturers.finalPjmk.nip,
    students: expectedStudents,
  });

  const xlsxDownload = await downloadSelectedFormat(page, fixture.classId, "xlsx");
  expect(xlsxDownload.suggestedFilename()).toMatch(/^DHK_.*\.xlsx$/);

  await assertDownloadedDhkXlsx(xlsxDownload, {
    className: fixture.className,
    pjmkName: fixture.lecturers.finalPjmk.name,
    pjmkNip: fixture.lecturers.finalPjmk.nip,
    students: expectedStudents,
  });
}

async function verifyTransientDownloadRetryAndEmptyRefusal(
  page: Page,
  databaseUrl: string,
  administratorId: string,
  fixture: DhkWiringFixture,
): Promise<void> {
  const endpointPattern = `**/api/classes/${fixture.classId}/documents/dhk*`;
  let failOnce = true;

  await page.route(endpointPattern, async (route) => {
    if (failOnce) {
      failOnce = false;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          error: {
            code: "DEPENDENCY_UNAVAILABLE",
            message: "Layanan dokumen belum siap. Coba lagi.",
          },
        }),
      });

      return;
    }

    await route.continue();
  });

  const preview = page.getByRole("region", { name: "Pratinjau Daftar Hadir Kuliah" });
  await page.getByRole("button", { name: "Unduh Dokumen" }).click();
  await expect(preview.getByRole("alert")).toContainText("Layanan dokumen belum siap. Coba lagi.");
  await captureWiringState(page, "download-error");

  const retryDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Coba lagi" }).click();
  const retryDownload = await retryDownloadPromise;
  expect(retryDownload.suggestedFilename()).toMatch(/\.xlsx$/);
  await page.unroute(endpointPattern);

  await clearDhkRosterInDb(databaseUrl, administratorId, fixture.classId);
  await page.evaluate(() => {
    document.documentElement.removeAttribute("data-printed-dhk");
    window.print = () => document.documentElement.setAttribute("data-printed-dhk", "opened");
  });

  await page.getByRole("button", { name: "Print" }).click();
  await expect(page.getByRole("region", { name: "Pratinjau Daftar Hadir Kuliah" })).toContainText(
    "Kelas belum memiliki peserta aktif.",
  );
  expect(await page.locator("html").getAttribute("data-printed-dhk")).toBeNull();
  await expect(page.getByRole("button", { name: "Print" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
  await captureWiringState(page, "empty-after-print-refresh");

  await enrollDhkStudentInDb(
    databaseUrl,
    administratorId,
    fixture.classId,
    fixture.students.first.id,
  );
  await page.reload({ waitUntil: "networkidle" });
  await clearDhkRosterInDb(databaseUrl, administratorId, fixture.classId);
  await page.getByRole("button", { name: "Unduh Dokumen" }).click();

  await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/dhk$`));
  await expect(page.getByRole("region", { name: "Pratinjau Daftar Hadir Kuliah" })).toContainText(
    "Kelas belum memiliki peserta aktif.",
  );
  await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
}

test("SEC-01 redirects unauthenticated DHK page access and refuses unauthenticated downloads", async ({
  page,
}) => {
  const randomClassId = "bcd15fab-903c-4a44-9d90-bef74919953c";

  await page.goto(`/kelas/${randomClassId}/dhk`, { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/login$/);

  const response = await page.request.get(`/api/classes/${randomClassId}/documents/dhk?format=pdf`);

  expect(response.status()).toBe(401);
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("AC-OP-001.01 AC-OP-001.02 AC-OP-001.03 AC-OP-001.04 AC-OP-001.05 AC-KL-002.04 AC-KL-003.05 wires empty refusal, live refresh before Print, and PDF/XLSX export", async ({
  page,
}) => {
  test.setTimeout(150_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhkWiringFixture();

  await seedDhkWiringFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    await page.goto(`/kelas/${fixture.classId}/dhk`, { waitUntil: "networkidle" });
    await expect(page.getByRole("region", { name: "Pratinjau Daftar Hadir Kuliah" })).toContainText(
      "Kelas belum memiliki peserta aktif.",
    );
    await expect(page.getByLabel("Format ekspor")).toBeDisabled();
    await expect(page.getByRole("button", { name: "Print" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
    await captureWiringState(page, "empty-initial");

    const emptyDownload = await page.request.get(
      `/api/classes/${fixture.classId}/documents/dhk?format=pdf`,
    );

    expect(emptyDownload.status()).toBe(422);
    await expect(emptyDownload.json()).resolves.toMatchObject({
      error: { code: "EMPTY_ROSTER" },
    });

    await enrollFirstStudentAndReplacePjmkViaUi(page, fixture);
    await verifyLivePrintAndExportsAfterDbUpdate(
      page,
      environment.DATABASE_URL,
      session.user.id,
      fixture,
    );
    await verifyTransientDownloadRetryAndEmptyRefusal(
      page,
      environment.DATABASE_URL,
      session.user.id,
      fixture,
    );
  } finally {
    await cleanupDhkWiringFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});
