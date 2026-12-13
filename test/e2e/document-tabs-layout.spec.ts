import { expect, test, type Locator, type Page } from "@playwright/test";
import { cleanupDhkFixture, createDhkFixture, seedDhkFixture } from "./fixtures/class-dhk";
import { cleanupDhunFixture, createDhunFixture, seedDhunFixture } from "./fixtures/class-dhun";
import {
  cleanupClassGradesFixture,
  createClassGradesFixture,
  type ClassGradesFixture,
} from "./fixtures/class-grades";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";
import { captureScreenshot, expectNoPageOverflow } from "./fixtures/screenshot-capture";

const widths = [1440, 900, 390] as const;

async function expectDocumentTab(
  page: Page,
  title: string,
  tabLabel: string,
  className: string,
): Promise<void> {
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Identitas kelas" })).toContainText(className);

  const tabs = page.getByRole("navigation", { name: "Navigasi detail kelas" });

  await expect(tabs.getByRole("link", { name: tabLabel })).toHaveAttribute("aria-current", "page");
}

function previewRegion(page: Page, name: string): Locator {
  return page.getByRole("region", { name });
}

async function expectScrollableTable(region: Locator): Promise<void> {
  const scrollable = await region
    .locator("table")
    .first()
    .evaluate((table) => {
      let ancestor = table.parentElement;

      while (ancestor) {
        const overflowX = getComputedStyle(ancestor).overflowX;

        if (
          (overflowX === "auto" || overflowX === "scroll") &&
          ancestor.scrollWidth > ancestor.clientWidth
        ) {
          return true;
        }

        ancestor = ancestor.parentElement;
      }

      return false;
    });

  expect(scrollable).toBe(true);
}

test("AC-UI-001.10 aligns the DHK tab preview and export toolbar at 1440, 900, and 390 px", async ({
  page,
}) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhkFixture(3);

  await seedDhkFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/kelas/${fixture.classId}/dhk`, { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle");

      await captureScreenshot(page, `dhk-${width}`);
      await expectNoPageOverflow(page);
      await expectDocumentTab(
        page,
        "Daftar Hadir Kuliah",
        "Daftar Hadir Kuliah",
        fixture.className,
      );

      const preview = previewRegion(page, "Pratinjau Daftar Hadir Kuliah");

      await expect(preview.getByLabel("Format ekspor")).toBeVisible();
      await expect(preview.getByRole("button", { name: "Print" })).toBeVisible();
      await expect(preview.getByRole("button", { name: "Unduh Dokumen" })).toBeVisible();

      const table = preview.getByRole("table", { name: "Daftar Hadir Kuliah 16 pertemuan" });

      await expect(table.getByRole("columnheader", { name: "Pertemuan 1 s/d 8" })).toHaveAttribute(
        "colspan",
        "8",
      );
      await expect(table.getByRole("columnheader", { name: "Pertemuan 9 s/d 16" })).toHaveAttribute(
        "colspan",
        "8",
      );
      await expect(table.getByRole("columnheader", { name: "Tanda Tangan" })).toBeVisible();

      if (width === 390) await expectScrollableTable(preview);
    }
  } finally {
    await cleanupDhkFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-UI-001.10 aligns the DHUN tab exam and export toolbar at 1440, 900, and 390 px", async ({
  page,
}) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhunFixture(3);

  await seedDhunFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/kelas/${fixture.classId}/dhu`, { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle");

      await captureScreenshot(page, `dhun-${width}`);
      await expectNoPageOverflow(page);
      await expectDocumentTab(
        page,
        "Daftar Hadir Ujian dan Nilai (DHUN)",
        "Daftar Hadir Ujian & Nilai",
        fixture.className,
      );

      const preview = previewRegion(page, "Pratinjau Daftar Hadir Ujian dan Nilai");

      await expect(preview.getByLabel("Jenis ujian")).toHaveValue("uas");
      await expect(preview.getByLabel("Format ekspor")).toBeVisible();
      await expect(preview.getByRole("button", { name: "Print" })).toBeVisible();
      await expect(preview.getByRole("button", { name: "Unduh Dokumen" })).toBeVisible();

      if (width === 390) await expectScrollableTable(preview);
    }

    await page.setViewportSize({ width: 390, height: 900 });
    await page.getByLabel("Jenis ujian").selectOption("uts");
    await expect(
      previewRegion(page, "Pratinjau Daftar Hadir Ujian dan Nilai").getByRole("article", {
        name: "Isi dokumen DHUN",
      }),
    ).toContainText("Ujian Tengah Semester (UTS)");
    await captureScreenshot(page, "dhun-uts-390");
    await expectNoPageOverflow(page);
  } finally {
    await cleanupDhunFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-UI-001.10 keeps the selected UTS after saving class information", async ({ page }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhunFixture(2);

  await seedDhunFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    await page.goto(`/kelas/${fixture.classId}/dhu`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");

    await page.getByLabel("Jenis ujian").selectOption("uts");
    await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/dhu\\?examType=uts$`));
    await expect(
      previewRegion(page, "Pratinjau Daftar Hadir Ujian dan Nilai").getByRole("article", {
        name: "Isi dokumen DHUN",
      }),
    ).toContainText("Ujian Tengah Semester (UTS)");

    await page.getByRole("button", { name: "Ubah informasi" }).click();

    const dialog = page.getByRole("dialog", { name: "Ubah informasi kelas" });

    await dialog.getByLabel("Tahun Angkatan").selectOption("2030");
    await dialog.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });
    await expect(page.getByRole("region", { name: "Identitas kelas" })).toContainText(" - 2030");

    await expect(page).toHaveURL(new RegExp(`/kelas/${fixture.classId}/dhu\\?examType=uts$`));
    await expect(page.getByLabel("Jenis ujian")).toHaveValue("uts");
    await expect(
      previewRegion(page, "Pratinjau Daftar Hadir Ujian dan Nilai").getByRole("article", {
        name: "Isi dokumen DHUN",
      }),
    ).toContainText("Ujian Tengah Semester (UTS)");
    await expect(page.getByLabel("Format ekspor")).toBeVisible();
    await expect(page.getByRole("button", { name: "Print" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Unduh Dokumen" })).toBeVisible();
    await captureScreenshot(page, "dhun-uts-after-class-save-1440");
  } finally {
    await cleanupDhunFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-UI-001.10 aligns Input Nilai and keeps numeric and letter saves working for the active class", async ({
  page,
}) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();

  const fixture: ClassGradesFixture = await createClassGradesFixture(
    environment.DATABASE_URL,
    session.user.id,
  );

  try {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/kelas/${fixture.classId}/nilai`, { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle");

      await captureScreenshot(page, `nilai-${width}`);
      await expectNoPageOverflow(page);
      await expectDocumentTab(page, "Input Nilai", "Input Nilai", fixture.className);
      await expect(
        page
          .getByRole("region", { name: "Pemilihan metode penilaian" })
          .getByLabel("Jenis input nilai"),
      ).toHaveValue("angka");

      const preview = previewRegion(page, "Pratinjau Formulir Nilai Terisi");

      await expect(preview.getByLabel("Format ekspor")).toBeVisible();
      await expect(preview.getByRole("button", { name: "Print" })).toBeVisible();
      await expect(preview.getByRole("button", { name: "Unduh Dokumen" })).toBeVisible();
      await expect(preview.getByRole("status")).toContainText(
        "Belum ada nilai tersimpan untuk peserta aktif.",
      );
    }

    await page.setViewportSize({ width: 1440, height: 900 });

    const numericInput = page.getByLabel(`Nilai angka untuk ${fixture.students.alpha.name}`);

    await numericInput.fill("85");
    await page.getByRole("button", { name: "Simpan nilai" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "1 perubahan nilai berhasil disimpan." }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("table", { name: "Daftar Nilai Mahasiswa" })
        .getByRole("row", { name: new RegExp(fixture.students.alpha.nim) }),
    ).toContainText("Tersimpan");
    await expect(
      previewRegion(page, "Pratinjau Formulir Nilai Terisi").getByRole("article", {
        name: "Isi dokumen Formulir Nilai Terisi",
      }),
    ).toBeVisible();
    await captureScreenshot(page, "nilai-numeric-saved-1440");

    await page.getByLabel("Jenis input nilai").selectOption("huruf");
    await page.getByLabel(`Nilai huruf untuk ${fixture.students.beta.name}`).selectOption("B+");
    await page.getByRole("button", { name: "Simpan nilai" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "1 perubahan nilai berhasil disimpan." }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("table", { name: "Daftar Nilai Mahasiswa" })
        .getByRole("row", { name: new RegExp(fixture.students.beta.nim) }),
    ).toContainText("Tersimpan");
    await captureScreenshot(page, "nilai-letter-saved-1440");
  } finally {
    await cleanupClassGradesFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});
