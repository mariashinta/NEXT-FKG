import { expect, test, type Locator, type Page } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  captureFilledGradeFormState,
  cleanupFilledGradeFormFixture,
  createFilledGradeFormFixture,
  seedFilledGradeFormFixture,
  type FilledGradeFormFixture,
} from "./fixtures/filled-grade-form";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

function previewRegion(page: Page): Locator {
  return page.getByRole("region", { name: "Pratinjau Formulir Nilai Terisi" });
}

async function assertDisabledPreviewControls(preview: Locator): Promise<void> {
  await expect(preview.getByLabel("Format ekspor")).toBeDisabled();
  await expect(preview.getByRole("button", { name: "Print" })).toBeDisabled();
  await expect(preview.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
}

async function verifyEmptyAndNoSavedGrades(
  page: Page,
  fixture: FilledGradeFormFixture,
): Promise<void> {
  await page.goto("/operasional/formulir-nilai", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/kelas(?:\?.*)?$/);
  await expect(page.locator('a[href="/operasional/formulir-nilai"]')).toHaveCount(0);
  await expect(
    page
      .getByRole("navigation", { name: "Navigasi Administrator" })
      .getByRole("link", { name: /Dokumen Operasional|Formulir Nilai/i }),
  ).toHaveCount(0);

  await page.goto(`/kelas/${fixture.emptyClassId}/nilai`, { waitUntil: "networkidle" });

  const emptyPreview = previewRegion(page);

  await expect(emptyPreview).toContainText("Kelas belum memiliki peserta aktif.");
  await assertDisabledPreviewControls(emptyPreview);

  await page.goto(`/kelas/${fixture.classId}`, { waitUntil: "networkidle" });
  await page
    .getByRole("navigation", { name: "Navigasi detail kelas" })
    .getByRole("link", { name: "Input Nilai" })
    .click();
  await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/nilai$`));

  const tabs = page.getByRole("navigation", { name: "Navigasi detail kelas" });

  await expect(tabs.getByRole("link", { name: /Formulir Nilai/i })).toHaveCount(0);
  await expect(page.getByLabel(/Filter (Kelas|Mata Kuliah|Semester)/i)).toHaveCount(0);
  await expect(page.getByLabel(/Ukuran Kertas/i)).toHaveCount(0);
  await expect(page.getByText(/Formulir Kosong/i)).toHaveCount(0);
  await expect(page.getByText(/Dokumen Gabungan/i)).toHaveCount(0);

  const preview = previewRegion(page);

  await expect(preview.getByRole("status")).toContainText(
    "Belum ada nilai tersimpan untuk peserta aktif.",
  );
  await expect(
    preview.getByRole("article", { name: "Isi dokumen Formulir Nilai Terisi" }),
  ).toHaveCount(0);
  await assertDisabledPreviewControls(preview);
  await captureFilledGradeFormState(page, "no-saved-grades");
}

async function verifySaveUpdatesPreviewAndExports(
  page: Page,
  fixture: FilledGradeFormFixture,
): Promise<void> {
  await page.getByLabel(`Nilai angka untuk ${fixture.studentNames[0]}`).fill("0");
  await page.getByLabel("Jenis input nilai").selectOption("huruf");
  await page.getByLabel(`Nilai huruf untuk ${fixture.studentNames[1]}`).selectOption("B+");
  await page.getByRole("button", { name: "Simpan nilai" }).click();

  await expect(
    page.getByRole("status").filter({ hasText: "2 perubahan nilai berhasil disimpan." }),
  ).toBeVisible();

  const preview = previewRegion(page);
  const article = preview.getByRole("article", { name: "Isi dokumen Formulir Nilai Terisi" });

  await expect(article).toBeVisible();
  await expect(article.getByRole("heading", { level: 3 })).toHaveText(
    "DOKUMEN: FORMULIR NILAI TERISI",
  );
  await expect(article).toContainText(fixture.className);
  await expect(article).toContainText(`${fixture.courseCode} - ${fixture.courseName}`);
  await expect(article).toContainText(fixture.programName);
  await expect(article).toContainText(
    "A ≥ 85 | B+ ≥ 75 | B ≥ 65 | C+ ≥ 55 | C ≥ 45 | D ≥ 35 | E < 35",
  );
  await expect(article).toContainText(fixture.lecturerNames[0]);
  await expect(article).toContainText(fixture.lecturerNames[1]);

  const table = article.getByRole("table", { name: "Formulir Nilai Terisi mahasiswa" });

  const firstRow = table.getByRole("row", {
    name: new RegExp(`${fixture.studentNims[0]}.*${fixture.studentNames[0]}`),
  });

  const secondRow = table.getByRole("row", {
    name: new RegExp(`${fixture.studentNims[1]}.*${fixture.studentNames[1]}`),
  });

  const thirdRow = table.getByRole("row", {
    name: new RegExp(`${fixture.studentNims[2]}.*${fixture.studentNames[2]}`),
  });

  await expect(firstRow.getByRole("cell").nth(3)).toHaveText("0");
  await expect(firstRow.getByRole("cell").nth(4)).toHaveText("E");
  await expect(secondRow.getByRole("cell").nth(3)).toHaveText("—");
  await expect(secondRow.getByRole("cell").nth(4)).toHaveText("B+");
  await expect(thirdRow.getByRole("cell").nth(3)).toHaveText("—");
  await expect(thirdRow.getByRole("cell").nth(4)).toHaveText("—");
  await captureFilledGradeFormState(page, "preview");

  await page.getByLabel("Jenis input nilai").selectOption("angka");
  await page.getByLabel(`Nilai angka untuk ${fixture.studentNames[0]}`).fill("90");
  await page.getByRole("button", { name: "Simpan nilai" }).click();

  await expect(
    page.getByRole("status").filter({ hasText: "1 perubahan nilai berhasil disimpan." }),
  ).toBeVisible();
  await expect(firstRow.getByRole("cell").nth(3)).toHaveText("90");
  await expect(firstRow.getByRole("cell").nth(4)).toHaveText("A");

  await preview.getByLabel("Format ekspor").selectOption("xlsx");

  const responsePromise = page.waitForResponse((response) =>
    response.url().includes(`/documents/filled-grade-form?format=xlsx`),
  );

  const downloadPromise = page.waitForEvent("download");

  await preview.getByRole("button", { name: "Unduh Dokumen" }).click();

  const [response, download] = await Promise.all([responsePromise, downloadPromise]);

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain(
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  expect(download.suggestedFilename()).toMatch(/^NILAI_.*\.xlsx$/i);

  await page.evaluate(() => {
    window.print = () => document.documentElement.setAttribute("data-grade-form-printed", "true");
  });
  await preview.getByRole("button", { name: "Print" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-grade-form-printed", "true");

  const endpointPattern = `**/api/classes/${fixture.classId}/documents/filled-grade-form*`;

  await page.route(endpointPattern, async (route) => {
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
  });

  await preview.getByRole("button", { name: "Unduh Dokumen" }).click();
  await expect(preview.getByRole("alert")).toContainText("Layanan dokumen belum siap. Coba lagi.");
  await captureFilledGradeFormState(page, "error");
  await page.unroute(endpointPattern);
}

async function assertPortraitPdfPages(page: Page, fixture: FilledGradeFormFixture): Promise<void> {
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const pdfLoadingTask = getDocument({ data: new Uint8Array(pdf) });
  const parsedPdf = await pdfLoadingTask.promise;

  try {
    expect(parsedPdf.numPages).toBeGreaterThan(1);

    const pageTexts: string[] = [];

    for (let pageNumber = 1; pageNumber <= parsedPdf.numPages; pageNumber += 1) {
      const printedPage = await parsedPdf.getPage(pageNumber);
      const viewport = printedPage.getViewport({ scale: 1 });
      const content = await printedPage.getTextContent();

      expect(viewport.width).toBeCloseTo(595.28, 0);
      expect(viewport.height).toBeCloseTo(841.89, 0);
      expect(viewport.height).toBeGreaterThan(viewport.width);
      pageTexts.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
    }

    const printedText = pageTexts.join(" ");

    for (const studentName of fixture.studentNames) {
      expect(printedText).toContain(studentName);
    }

    expect(printedText).toContain("DOKUMEN: FORMULIR NILAI TERISI");
    expect(printedText).toContain(fixture.lecturerNames[0]);
    expect(printedText).toContain(fixture.lecturerNames[1]);
    expect(printedText).not.toContain("Simpan nilai");
    expect(printedText).not.toContain("Unduh Dokumen");
  } finally {
    await pdfLoadingTask.destroy();
  }
}

test("AC-OP-003.07 AC-OP-004.01 AC-OP-004.02 shows Formulir Nilai Terisi in Input Nilai tab, transitions from empty states on save, updates on re-save, and exports", async ({
  page,
}) => {
  test.setTimeout(90_000);

  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createFilledGradeFormFixture();

  await seedFilledGradeFormFixture(environment.DATABASE_URL, session.user.id, fixture, false);

  try {
    await verifyEmptyAndNoSavedGrades(page, fixture);
    await verifySaveUpdatesPreviewAndExports(page, fixture);
  } finally {
    await cleanupFilledGradeFormFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-OP-004.01 hides grade editor controls in print mode and verifies Chromium A4 pagination", async ({
  page,
  browserName,
}) => {
  test.setTimeout(90_000);

  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createFilledGradeFormFixture(30);

  await seedFilledGradeFormFixture(environment.DATABASE_URL, session.user.id, fixture, true);

  try {
    await page.goto(`/kelas/${fixture.classId}/nilai`, { waitUntil: "networkidle" });
    await expect(
      previewRegion(page).getByRole("article", { name: "Isi dokumen Formulir Nilai Terisi" }),
    ).toBeVisible();

    await page.emulateMedia({ media: "print" });
    const printArticle = page.getByRole("article", { name: "Isi dokumen Formulir Nilai Terisi" });
    await expect(printArticle).toBeVisible();
    await expect(printArticle.getByRole("heading", { level: 3 })).toHaveText(
      "DOKUMEN: FORMULIR NILAI TERISI",
    );
    await expect(page.getByRole("button", { name: "Simpan nilai" })).toBeHidden();
    await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeHidden();
    await captureFilledGradeFormState(page, "print", false);

    if (browserName === "chromium") {
      await assertPortraitPdfPages(page, fixture);
    }
  } finally {
    await cleanupFilledGradeFormFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});
