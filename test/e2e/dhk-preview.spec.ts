import { mkdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { cleanupDhkFixture, createDhkFixture, seedDhkFixture } from "./fixtures/class-dhk";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

async function captureState(page: Page, name: string, fullPage = true): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S3-03-${name}.png`, fullPage });
}

test("AC-OP-001.01 shows the DHK preview in its class context without filters", async ({
  page,
}) => {
  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhkFixture();

  await seedDhkFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    await page.goto(`/kelas/${fixture.classId}`, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Rincian Kelas" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Identitas kelas" })).toContainText(
      fixture.className,
    );
    await page
      .getByRole("navigation", { name: "Navigasi detail kelas" })
      .getByRole("link", { name: "Daftar Hadir Kuliah" })
      .click();

    const preview = page.getByRole("region", { name: "Pratinjau Daftar Hadir Kuliah" });

    await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/dhk$`), {
      timeout: 20_000,
    });
    await expect(preview).toBeVisible({ timeout: 20_000 });
    await expect(preview).toContainText(fixture.className);
    await expect(preview).toContainText(`Mata Kuliah DHK ${fixture.suffix}`);
    await expect(preview).toContainText(/Ganjil \d{4}\/\d{4}/);
    await expect(page.getByLabel("Format ekspor")).toBeVisible();
    await expect(page.getByRole("button", { name: "Print" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Navigasi detail kelas" })).toContainText(
      "Daftar Hadir Kuliah",
    );
    await expect(page.getByLabel(/Filter (Kelas|Mata Kuliah|Semester)/i)).toHaveCount(0);
    await captureState(page, "preview");
  } finally {
    await cleanupDhkFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-OP-001.03 shows the roster, sixteen meetings, recap, and signature area", async ({
  page,
  browserName,
}) => {
  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhkFixture(30);

  await seedDhkFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    await page.goto(`/kelas/${fixture.classId}/dhk`, { waitUntil: "networkidle" });

    const document = page.getByRole("article", { name: "Isi dokumen DHK" });
    const table = document.getByRole("table", { name: "Daftar Hadir Kuliah 16 pertemuan" });

    await expect(table).toBeVisible();
    await expect(
      table.getByRole("columnheader", { name: "Pertemuan 1 s/d 8", exact: true }),
    ).toHaveAttribute("colspan", "8");
    await expect(
      table.getByRole("columnheader", { name: "Pertemuan 9 s/d 16", exact: true }),
    ).toHaveAttribute("colspan", "8");
    await expect(
      table.getByRole("columnheader", { name: "Tanda Tangan", exact: true }),
    ).toBeVisible();
    await expect(
      table.getByRole("columnheader", { name: "Total Hadir", exact: true }),
    ).toBeVisible();
    await expect(
      table.getByRole("columnheader", { name: "Persentase (%)", exact: true }),
    ).toBeVisible();

    for (let meeting = 1; meeting <= 16; meeting += 1) {
      await expect(
        table.getByRole("columnheader", { name: String(meeting), exact: true }),
      ).toHaveCount(1);
    }

    for (const [index, studentName] of fixture.studentNames.entries()) {
      await expect(
        table.getByRole("row", {
          name: new RegExp(`${fixture.studentNims[index]}.*${studentName}`),
        }),
      ).toBeVisible();
    }

    await expect(table).toContainText("Tanggal Pelaksanaan");
    await expect(table).toContainText("Paraf Dosen Pengampu");

    const signature = document.getByRole("region", { name: "Tanda tangan Dosen PJMK" });

    await expect(signature).toContainText("Mengetahui / Mengesahkan");
    await expect(signature).toContainText(fixture.lecturerNames[0]);
    await page.emulateMedia({ media: "print" });
    await captureState(page, "print", false);

    if (browserName === "chromium") {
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

          expect(viewport.width).toBeCloseTo(841.89, 0);
          expect(viewport.height).toBeCloseTo(595.28, 0);
          expect(viewport.width).toBeGreaterThan(viewport.height);
          pageTexts.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
        }

        const printedText = pageTexts.join(" ");

        for (const studentName of fixture.studentNames) {
          expect(printedText).toContain(studentName);
        }

        expect(printedText).toContain("Tanggal Pelaksanaan");
        expect(printedText).toContain("Paraf Dosen Pengampu");
        expect(printedText).toContain("Mengetahui / Mengesahkan,");
        expect(printedText).toContain(fixture.lecturerNames[0]);
      } finally {
        await pdfLoadingTask.destroy();
      }
    }
  } finally {
    await cleanupDhkFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-OP-001.02 downloads the selected XLSX format", async ({ page }) => {
  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhkFixture();

  await seedDhkFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    await page.goto(`/kelas/${fixture.classId}/dhk`, { waitUntil: "networkidle" });
    await page.getByLabel("Format ekspor").selectOption("xlsx");

    const responsePromise = page.waitForResponse((response) =>
      response.url().includes(`/documents/dhk?format=xlsx`),
    );

    const downloadPromise = page.waitForEvent("download");

    await page.getByRole("button", { name: "Unduh Dokumen" }).click();

    const [response, download] = await Promise.all([responsePromise, downloadPromise]);

    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(download.suggestedFilename()).toMatch(/\.xlsx$/i);
  } finally {
    await cleanupDhkFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-OP-001.02 Print calls the browser print API", async ({ page }) => {
  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhkFixture();

  await seedDhkFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    await page.goto(`/kelas/${fixture.classId}/dhk`, { waitUntil: "networkidle" });
    await page.evaluate(() => {
      window.print = () => document.documentElement.setAttribute("data-print-opened", "true");
    });
    await page.getByRole("button", { name: "Print" }).click();

    await expect(page.locator("html")).toHaveAttribute("data-print-opened", "true");
  } finally {
    await cleanupDhkFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-OP-001.05 refuses printing or download when the roster is empty", async ({ page }) => {
  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhkFixture();

  await seedDhkFixture(environment.DATABASE_URL, session.user.id, fixture, false);

  try {
    await page.goto(`/kelas/${fixture.classId}/dhk`, { waitUntil: "networkidle" });

    const preview = page.getByRole("region", { name: "Pratinjau Daftar Hadir Kuliah" });

    await expect(preview).toContainText("Kelas belum memiliki peserta aktif.");
    await expect(preview.getByRole("article", { name: "Isi dokumen DHK" })).toHaveCount(0);
    await expect(page.getByLabel("Format ekspor")).toBeDisabled();
    await expect(page.getByRole("button", { name: "Print" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
    await captureState(page, "empty");
  } finally {
    await cleanupDhkFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});
