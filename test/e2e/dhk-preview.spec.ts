import { mkdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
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
    await expect(page.getByRole("heading", { name: fixture.className })).toBeVisible();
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
}) => {
  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhkFixture();

  await seedDhkFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    await page.goto(`/kelas/${fixture.classId}/dhk`, { waitUntil: "networkidle" });

    const document = page.getByRole("article", { name: "Isi dokumen DHK" });
    const table = document.getByRole("table", { name: "Daftar Hadir Kuliah 16 pertemuan" });

    await expect(table).toBeVisible();
    await expect(
      table.getByRole("columnheader", { name: "Pertemuan 1 s/d 16", exact: true }),
    ).toHaveAttribute("colspan", "16");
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

test("AC-OP-001.02 Print opens the browser print dialog", async ({ page }) => {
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
