import { expect, test } from "@playwright/test";
import { createDhkFixture, cleanupDhkFixture, seedDhkFixture } from "./fixtures/class-dhk";
import { collectContrastIssues, expectVisibleKeyboardOutline } from "./fixtures/cross-screen-audit";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";
import { captureScreenshot, expectNoPageOverflow } from "./fixtures/screenshot-capture";

const auditWidths = [1440, 900, 390] as const;

test("AC-UI-001.12 keeps all Sprint 6 routes free of overflow across 1440, 900, and 390 px", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);

  const loginContext = await browser.newContext();
  const loginPage = await loginContext.newPage();

  try {
    for (const width of auditWidths) {
      await loginPage.setViewportSize({ width, height: 900 });
      await loginPage.goto("/login", { waitUntil: "networkidle" });
      await expect(loginPage.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoPageOverflow(loginPage);
    }
  } finally {
    await loginContext.close();
  }

  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhkFixture(2);

  await seedDhkFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByRole("link", { name: "Buka NEXT FKG" })).toHaveAttribute(
      "href",
      "/login",
    );

    await page.goto("/operasional/formulir-nilai", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/kelas$/);

    const routes: Array<{ key: string; path: string; activeTab?: string }> = [
      { key: "dashboard", path: "/dashboard" },
      { key: "program-studi", path: "/master-data/program-studi" },
      { key: "tahun-ajaran", path: "/master-data/tahun-ajaran" },
      { key: "mata-kuliah", path: "/master-data/mata-kuliah" },
      { key: "mahasiswa", path: "/master-data/mahasiswa" },
      { key: "impor-mahasiswa", path: "/master-data/mahasiswa/impor" },
      { key: "dosen", path: "/master-data/dosen" },
      { key: "impor-dosen", path: "/master-data/dosen/impor" },
      { key: "kelas", path: "/kelas" },
      { key: "kelas-detail", path: `/kelas/${fixture.classId}`, activeTab: "Info" },
      {
        key: "kelas-mahasiswa",
        path: `/kelas/${fixture.classId}/mahasiswa`,
        activeTab: "Mahasiswa",
      },
      { key: "kelas-dosen", path: `/kelas/${fixture.classId}/dosen`, activeTab: "Dosen" },
      {
        key: "kelas-dhk",
        path: `/kelas/${fixture.classId}/dhk`,
        activeTab: "Daftar Hadir Kuliah",
      },
      {
        key: "kelas-dhu",
        path: `/kelas/${fixture.classId}/dhu`,
        activeTab: "Daftar Hadir Ujian & Nilai",
      },
      { key: "kelas-nilai", path: `/kelas/${fixture.classId}/nilai`, activeTab: "Input Nilai" },
      {
        key: "kelas-arsip",
        path: `/kelas/${fixture.classId}/arsip`,
        activeTab: "Arsip Digital",
      },
      { key: "arsip-global", path: "/arsip/verifikasi" },
    ];

    for (const route of routes) {
      for (const width of auditWidths) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(route.path, { waitUntil: "networkidle" });

        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expectNoPageOverflow(page);

        if (width >= 900) {
          const sidebar = page.getByRole("complementary", { name: "Navigasi utama" });
          await expect(sidebar.locator('a[aria-current="page"]')).toHaveCount(1);
        }

        if (route.activeTab) {
          const tabs = page.getByRole("navigation", { name: "Navigasi detail kelas" });
          await expect(tabs.getByRole("link", { name: route.activeTab })).toHaveAttribute(
            "aria-current",
            "page",
          );
        }

        if (route.key === "dashboard" || route.key === "mahasiswa" || route.key === "dosen") {
          await captureScreenshot(page, `${route.key}-${width}`);
        }
      }
    }
  } finally {
    await cleanupDhkFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-UI-001.12 enforces WCAG AA contrast across Login, Dashboard, Master Data, Kelas, and Arsip", async ({
  browser,
  page,
}) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);

  const loginContext = await browser.newContext();
  const loginPage = await loginContext.newPage();

  try {
    await loginPage.setViewportSize({ width: 1440, height: 900 });
    await loginPage.goto("/login", { waitUntil: "networkidle" });
    expect(await collectContrastIssues(loginPage), "Contrast issues on /login").toEqual([]);
  } finally {
    await loginContext.close();
  }

  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhkFixture(2);

  await seedDhkFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    const routes = [
      "/dashboard",
      "/master-data/mahasiswa",
      "/master-data/mahasiswa/impor",
      "/master-data/dosen",
      "/master-data/dosen/impor",
      "/kelas",
      `/kelas/${fixture.classId}`,
      `/kelas/${fixture.classId}/nilai`,
      `/kelas/${fixture.classId}/arsip`,
      "/arsip/verifikasi",
    ];

    await page.setViewportSize({ width: 1440, height: 900 });

    for (const route of routes) {
      await page.goto(route, { waitUntil: "networkidle" });
      expect(await collectContrastIssues(page), `Contrast issues on ${route}`).toEqual([]);
    }
  } finally {
    await cleanupDhkFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-UI-001.12 preserves visible keyboard focus across tabs, drawer, and dialogs", async ({
  page,
}) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const environment = qaAdminEnvironment();
  const fixture = createDhkFixture(2);

  await seedDhkFixture(environment.DATABASE_URL, session.user.id, fixture);

  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/kelas/${fixture.classId}`, { waitUntil: "networkidle" });

    const tabs = page.getByRole("navigation", { name: "Navigasi detail kelas" });
    const infoTab = tabs.getByRole("link", { name: "Info" });

    await infoTab.focus();
    await page.keyboard.press("Tab");
    const studentsTab = tabs.getByRole("link", { name: "Mahasiswa" });
    await expectVisibleKeyboardOutline(studentsTab, "Class detail tab link");
    await captureScreenshot(page, "kelas-tab-focus-1440");

    await page.goto(`/kelas/${fixture.classId}/mahasiswa`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Tambah peserta" }).click();
    const enrollmentDialog = page.getByRole("dialog", { name: "Pilih mahasiswa" });
    await expect(enrollmentDialog).toBeVisible();
    const enrollmentCancel = enrollmentDialog.getByRole("button", { name: "Tutup dialog" });
    const enrollmentSearch = enrollmentDialog.getByLabel("Cari mahasiswa");
    await expect(enrollmentSearch).toBeEnabled();
    await enrollmentSearch.focus();
    await page.keyboard.press("Shift+Tab");
    await expectVisibleKeyboardOutline(enrollmentCancel, "Enrollment dialog Tutup dialog button");
    await page.keyboard.press("Escape");
    await expect(enrollmentDialog).toBeHidden();

    await page.goto(`/kelas/${fixture.classId}/dosen`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Tambah pengampu" }).click();
    const lecturerDialog = page.getByRole("dialog", { name: "Tambah Dosen Pengampu" });
    await expect(lecturerDialog).toBeVisible();
    const lecturerClose = lecturerDialog.getByRole("button", { name: "Tutup dialog" });
    await lecturerDialog.getByLabel("Filter departemen pengampu").focus();
    await page.keyboard.press("Shift+Tab");
    await expectVisibleKeyboardOutline(lecturerClose, "Lecturer dialog Tutup dialog button");
    await page.keyboard.press("Escape");
    await expect(lecturerDialog).toBeHidden();

    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto("/dashboard", { waitUntil: "networkidle" });
    const menuButton = page.getByRole("button", { name: "Menu" });
    await menuButton.focus();
    await page.keyboard.press("Enter");
    const drawer = page.getByRole("dialog", { name: "Menu Administrator" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("button", { name: "Tutup panel navigasi" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expectVisibleKeyboardOutline(
      drawer.getByRole("link", { name: /NEXT Operasional Akademik/i }),
      "Drawer brand link",
    );
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(menuButton).toBeFocused();
  } finally {
    await cleanupDhkFixture(environment.DATABASE_URL, session.user.id, fixture);
  }
});
