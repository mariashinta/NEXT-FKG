import { mkdir } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  cleanupDhunFixture,
  createDhunFixture,
  seedDhunFixture,
  type DhunFixture,
} from "./fixtures/class-dhun";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

async function captureDhunState(page: Page, name: string, fullPage = true): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S3-05-${name}.png`, fullPage });
}

async function assertPortraitPdfPages(page: Page, fixture: DhunFixture): Promise<void> {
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

    expect(printedText).toContain("Berita Acara Ujian");
    expect(printedText).toContain(fixture.lecturerNames[0]);
    expect(printedText).toContain(fixture.lecturerNames[1]);
    expect(printedText).toContain(fixture.lecturerNames[2]);
  } finally {
    await pdfLoadingTask.destroy();
  }
}

async function assertRosterAndGradesTable(document: Locator, fixture: DhunFixture): Promise<void> {
  const table = document.getByRole("table", { name: "Daftar Hadir Ujian dan Nilai mahasiswa" });

  await expect(table).toBeVisible();

  for (const column of [
    "No",
    "NIM",
    "Nama Mahasiswa",
    "Tanda Tangan Mahasiswa (Ujian)",
    "Nilai Angka",
    "Nilai Huruf",
    "Catatan / Keterangan",
  ]) {
    await expect(table.getByRole("columnheader", { name: column, exact: true })).toBeVisible();
  }

  for (const [index, studentName] of fixture.studentNames.entries()) {
    await expect(
      table.getByRole("row", {
        name: new RegExp(`${fixture.studentNims[index]}.*${studentName}`),
      }),
    ).toBeVisible();
  }

  const zeroRow = table.getByRole("row", {
    name: new RegExp(`${fixture.studentNims[0]}.*${fixture.studentNames[0]}`),
  });

  await expect(zeroRow.getByRole("cell").nth(4)).toHaveText("0");
  await expect(zeroRow.getByRole("cell").nth(5)).toHaveText("E");

  const directLetterRow = table.getByRole("row", {
    name: new RegExp(`${fixture.studentNims[1]}.*${fixture.studentNames[1]}`),
  });

  await expect(directLetterRow.getByRole("cell").nth(4)).toHaveText("—");
  await expect(directLetterRow.getByRole("cell").nth(5)).toHaveText("B+");
}

test("AC-OP-002.01 shows DHUN preview in class context, switches UTS/UAS, prints, and downloads selected format", async ({
  page,
}) => {
  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhunFixture();

  await seedDhunFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    await page.goto(`/kelas/${fixture.classId}`, { waitUntil: "networkidle" });
    await page
      .getByRole("navigation", { name: "Navigasi detail kelas" })
      .getByRole("link", { name: "Daftar Hadir Ujian & Nilai" })
      .click();

    await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/dhu$`), {
      timeout: 20_000,
    });

    const contextHeader = page.getByRole("region", { name: "Identitas kelas" });
    await expect(contextHeader).toContainText(fixture.className);
    await expect(contextHeader).toContainText(`Mata Kuliah DHUN ${fixture.suffix}`);
    await expect(contextHeader).toContainText(/Ganjil \d{4}\/\d{4}/);

    await expect(page.getByLabel(/Filter (Kelas|Mata Kuliah|Semester)/i)).toHaveCount(0);
    await expect(page.getByText(/Ringkasan Berkas Ekspor/i)).toHaveCount(0);
    await expect(page.getByLabel(/Ukuran Kertas/i)).toHaveCount(0);

    const preview = page.getByRole("region", { name: "Pratinjau Daftar Hadir Ujian dan Nilai" });
    await expect(preview).toBeVisible();
    await expect(page.getByLabel("Jenis ujian")).toHaveValue("uas");
    await expect(page.getByLabel("Format ekspor")).toBeVisible();
    await expect(page.getByRole("button", { name: "Print" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeVisible();

    await page.getByLabel("Jenis ujian").selectOption("uts");
    await expect(page.getByRole("article", { name: "Isi dokumen DHUN" })).toContainText(
      "Ujian Tengah Semester (UTS)",
    );
    await captureDhunState(page, "preview");

    await page.getByLabel("Format ekspor").selectOption("xlsx");

    const responsePromise = page.waitForResponse((response) =>
      response.url().includes(`/documents/dhun?format=xlsx&examType=uts`),
    );

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Unduh Dokumen" }).click();

    const [response, download] = await Promise.all([responsePromise, downloadPromise]);

    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(download.suggestedFilename()).toMatch(/^DHUN-UTS_.*\.xlsx$/i);

    await page.evaluate(() => {
      window.print = () => document.documentElement.setAttribute("data-dhun-print-opened", "true");
    });
    await page.getByRole("button", { name: "Print" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-dhun-print-opened", "true");

    const endpointPattern = `**/api/classes/${fixture.classId}/documents/dhun*`;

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

    await page.getByRole("button", { name: "Unduh Dokumen" }).click();
    await expect(preview.getByRole("alert")).toContainText(
      "Layanan dokumen belum siap. Coba lagi.",
    );
    await captureDhunState(page, "error");
    await page.unroute(endpointPattern);
  } finally {
    await cleanupDhunFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-OP-002.02 renders DHUN attendance, grades, berita acara, PJMK/Pengampu signatures, and portrait print pages", async ({
  page,
  browserName,
}) => {
  test.setTimeout(90_000);

  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhunFixture(30);

  await seedDhunFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    await page.goto(`/kelas/${fixture.classId}/dhk`, { waitUntil: "networkidle" });
    await page
      .getByRole("navigation", { name: "Navigasi detail kelas" })
      .getByRole("link", { name: "Daftar Hadir Ujian & Nilai" })
      .click();
    await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/dhu$`), {
      timeout: 20_000,
    });

    const document = page.getByRole("article", { name: "Isi dokumen DHUN" });
    await assertRosterAndGradesTable(document, fixture);

    const minutes = document.getByRole("region", { name: "Berita Acara Ujian" });
    await expect(minutes).toContainText("Tanggal Ujian:");
    await expect(minutes).toContainText("Ruang Ujian:");
    await expect(minutes).toContainText("Jumlah Peserta Terdaftar: 30");

    const signatures = document.getByRole("region", {
      name: "Tanda tangan Dosen PJMK dan Pengampu",
    });

    await expect(signatures).toContainText("Dosen Pengampu / Penguji,");
    await expect(signatures).toContainText(fixture.lecturerNames[1]);
    await expect(signatures).toContainText(fixture.lecturerNames[2]);
    await expect(signatures).toContainText("Dosen PJMK,");
    await expect(signatures).toContainText(fixture.lecturerNames[0]);

    await page.emulateMedia({ media: "print" });
    await captureDhunState(page, "print", false);

    if (browserName === "chromium") {
      await assertPortraitPdfPages(page, fixture);
    }
  } finally {
    await cleanupDhunFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-OP-002.04 informs when DHUN roster is empty and disables export and print controls", async ({
  page,
}) => {
  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhunFixture();

  await seedDhunFixture(environment.DATABASE_URL, session.user.id, fixture, false);

  try {
    await page.goto(`/kelas/${fixture.classId}/dhu`, { waitUntil: "networkidle" });

    await expect(page.getByRole("region", { name: "Identitas kelas" })).toContainText(
      fixture.className,
    );

    const preview = page.getByRole("region", { name: "Pratinjau Daftar Hadir Ujian dan Nilai" });
    await expect(preview).toContainText("Kelas belum memiliki peserta aktif.");
    await expect(preview.getByRole("article", { name: "Isi dokumen DHUN" })).toHaveCount(0);
    await expect(page.getByLabel("Jenis ujian")).toBeDisabled();
    await expect(page.getByLabel("Format ekspor")).toBeDisabled();
    await expect(page.getByRole("button", { name: "Print" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
    await captureDhunState(page, "empty");
  } finally {
    await cleanupDhunFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});
