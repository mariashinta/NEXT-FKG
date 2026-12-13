import { expect, test, type Page } from "@playwright/test";
import { assertDownloadedDhunPdf, assertDownloadedDhunXlsx } from "./fixtures/dhun-file-assertions";
import {
  cleanupDhunWiringFixture,
  createDhunWiringFixture,
  seedDhunWiringFixture,
  setDhunRosterActiveInDb,
  updateDhunStateInDb,
  type DhunWiringFixture,
} from "./fixtures/dhun-wiring";
import {
  captureDhunWiringState,
  downloadDhunFormat,
  enrollTwoStudentsAndSaveGradesViaUi,
  updatePjmkAndPengampuViaUi,
} from "./fixtures/dhun-wiring-steps";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

async function verifyLivePrintAndExportsAfterDbUpdate(
  page: Page,
  databaseUrl: string,
  administratorId: string,
  fixture: DhunWiringFixture,
): Promise<void> {
  await updateDhunStateInDb(databaseUrl, administratorId, fixture);

  await page.evaluate((nim) => {
    window.print = () => {
      const article = document.querySelector('article[aria-label="Isi dokumen DHUN"]');
      document.documentElement.setAttribute("data-printed-dhun", article?.textContent ?? "");

      const row = Array.from(article?.querySelectorAll("tbody tr") ?? []).find(
        (candidate) => candidate.children.item(1)?.textContent === nim,
      );

      const grades = [row?.children.item(4)?.textContent, row?.children.item(5)?.textContent];
      document.documentElement.setAttribute("data-printed-dhun-grades", JSON.stringify(grades));
    };
  }, fixture.students.third.nim);

  await page.getByRole("button", { name: "Print" }).click();

  await expect
    .poll(() => page.locator("html").getAttribute("data-printed-dhun"))
    .toContain(fixture.lecturers.finalPengampu.name);

  const printedText = await page.locator("html").getAttribute("data-printed-dhun");

  expect(printedText).toContain("Ujian Tengah Semester (UTS)");
  expect(printedText).toContain(fixture.students.second.name);
  expect(printedText).toContain(fixture.students.third.name);
  await expect(page.locator("html")).toHaveAttribute(
    "data-printed-dhun-grades",
    JSON.stringify(["87.5", "A"]),
  );
  expect(printedText).toContain("Jumlah Peserta Terdaftar: 2");
  expect(printedText).toContain(fixture.lecturers.pengampuTwo.name);
  expect(printedText).toContain(fixture.lecturers.finalPengampu.name);
  expect(printedText).not.toContain(fixture.students.first.name);
  expect(printedText).not.toContain(fixture.lecturers.pengampuOne.name);

  const expectedStudents = [
    {
      nim: fixture.students.second.nim,
      name: fixture.students.second.name,
      numericGrade: null,
      letterGrade: "B+",
    },
    {
      nim: fixture.students.third.nim,
      name: fixture.students.third.name,
      numericGrade: 87.5,
      letterGrade: "A",
    },
  ];

  const expectedExcluded = [
    fixture.students.first.nim,
    fixture.students.first.name,
    fixture.lecturers.initialPjmk.name,
    fixture.lecturers.initialPengampu.name,
    fixture.lecturers.pengampuOne.name,
  ];

  const pdfDownload = await downloadDhunFormat(page, fixture.classId, "pdf", "uts");
  expect(pdfDownload.suggestedFilename()).toMatch(/^DHUN-UTS_.*\.pdf$/);

  await assertDownloadedDhunPdf(pdfDownload, {
    className: fixture.className,
    examType: "uts",
    pjmk: fixture.lecturers.replacementPjmk,
    pengampu: [fixture.lecturers.pengampuTwo, fixture.lecturers.finalPengampu],
    excludedNames: expectedExcluded,
    students: expectedStudents,
  });

  await page.getByLabel("Jenis ujian").selectOption("uas");
  await expect(page.getByRole("article", { name: "Isi dokumen DHUN" })).toContainText(
    "Ujian Akhir Semester (UAS)",
  );
  await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeEnabled();

  const xlsxDownload = await downloadDhunFormat(page, fixture.classId, "xlsx", "uas");
  expect(xlsxDownload.suggestedFilename()).toMatch(/^DHUN-UAS_.*\.xlsx$/);

  await assertDownloadedDhunXlsx(xlsxDownload, {
    className: fixture.className,
    examType: "uas",
    pjmk: fixture.lecturers.replacementPjmk,
    pengampu: [fixture.lecturers.pengampuTwo, fixture.lecturers.finalPengampu],
    excludedNames: expectedExcluded,
    students: expectedStudents,
  });
}

async function verifyTransientRetryAndEmptyRefusal(
  page: Page,
  databaseUrl: string,
  administratorId: string,
  fixture: DhunWiringFixture,
): Promise<void> {
  const endpointPattern = `**/api/classes/${fixture.classId}/documents/dhun*`;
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

  const preview = page.getByRole("region", { name: "Pratinjau Daftar Hadir Ujian dan Nilai" });
  await page.getByRole("button", { name: "Unduh Dokumen" }).click();
  await expect(preview.getByRole("alert")).toContainText("Layanan dokumen belum siap. Coba lagi.");
  await captureDhunWiringState(page, "download-error");

  const retryDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Coba lagi" }).click();
  const retryDownload = await retryDownloadPromise;
  expect(retryDownload.suggestedFilename()).toMatch(/^DHUN-UAS_.*\.xlsx$/);
  await page.unroute(endpointPattern);

  await setDhunRosterActiveInDb(databaseUrl, administratorId, fixture.classId, null);
  await page.evaluate(() => {
    document.documentElement.removeAttribute("data-printed-dhun");
    window.print = () => document.documentElement.setAttribute("data-printed-dhun", "opened");
  });

  await page.getByRole("button", { name: "Print" }).click();
  await expect(preview).toContainText("Kelas belum memiliki peserta aktif.");
  expect(await page.locator("html").getAttribute("data-printed-dhun")).toBeNull();
  await expect(page.getByLabel("Jenis ujian")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Print" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
  await captureDhunWiringState(page, "empty-after-print-refresh");

  await setDhunRosterActiveInDb(
    databaseUrl,
    administratorId,
    fixture.classId,
    fixture.students.second.id,
  );
  await page.reload({ waitUntil: "networkidle" });
  await setDhunRosterActiveInDb(databaseUrl, administratorId, fixture.classId, null);
  await page.getByRole("button", { name: "Unduh Dokumen" }).click();

  await expect(preview).toContainText("Kelas belum memiliki peserta aktif.");
  await expect(preview.getByRole("article", { name: "Isi dokumen DHUN" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
}

test("SEC-01 redirects unauthenticated DHUN page access and refuses unauthenticated downloads", async ({
  page,
}) => {
  const randomClassId = "bcd15fab-903c-4a44-9d90-bef74919953c";

  await page.goto(`/kelas/${randomClassId}/dhu`, { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/login$/);

  const response = await page.request.get(
    `/api/classes/${randomClassId}/documents/dhun?format=pdf&examType=uas`,
  );

  expect(response.status()).toBe(401);
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("AC-OP-002.01 AC-OP-002.02 AC-OP-002.03 AC-OP-002.04 AC-KL-002.04 AC-KL-003.04 AC-KL-003.05 AC-UMUM.03 wires empty refusal, live mutations, Print refresh, and PDF/XLSX export", async ({
  page,
}) => {
  test.setTimeout(150_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhunWiringFixture();

  await seedDhunWiringFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    await page.goto(`/kelas/${fixture.classId}/dhu`, { waitUntil: "networkidle" });
    await expect(page.getByRole("region", { name: "Identitas kelas" })).toContainText(
      fixture.className,
    );

    const preview = page.getByRole("region", { name: "Pratinjau Daftar Hadir Ujian dan Nilai" });
    await expect(preview).toContainText("Kelas belum memiliki peserta aktif.");
    await expect(page.getByLabel("Jenis ujian")).toBeDisabled();
    await expect(page.getByLabel("Format ekspor")).toBeDisabled();
    await expect(page.getByRole("button", { name: "Print" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
    await captureDhunWiringState(page, "empty-initial");

    const emptyPdf = await page.request.get(
      `/api/classes/${fixture.classId}/documents/dhun?format=pdf&examType=uas`,
    );

    expect(emptyPdf.status()).toBe(422);
    expect(emptyPdf.headers()["cache-control"]).toContain("no-store");
    await expect(emptyPdf.json()).resolves.toMatchObject({ error: { code: "EMPTY_ROSTER" } });

    await enrollTwoStudentsAndSaveGradesViaUi(page, fixture);
    await updatePjmkAndPengampuViaUi(page, fixture);
    await verifyLivePrintAndExportsAfterDbUpdate(
      page,
      environment.DATABASE_URL,
      session.user.id,
      fixture,
    );
    await verifyTransientRetryAndEmptyRefusal(
      page,
      environment.DATABASE_URL,
      session.user.id,
      fixture,
    );
  } finally {
    await cleanupDhunWiringFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});
