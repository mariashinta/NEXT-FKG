import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  captureClassShortcutState,
  cleanupDashboardShortcutFixture,
  denyClassPickerRead,
  seedDashboardShortcutFixture,
  type DashboardShortcutFixture,
} from "./fixtures/dashboard-class-shortcuts";
import {
  readArchiveTestEnvironment,
  type ArchiveTestEnvironment,
} from "./fixtures/class-archive-storage-helpers";
import { signInAsQaAdmin } from "./fixtures/qa-admin";

const shortcuts = [
  { label: "Daftar Hadir Kuliah (DHK)", tab: "dhk" },
  { label: "Daftar Hadir Ujian dan Nilai (DHUN)", tab: "dhu" },
  { label: "Input Nilai", tab: "nilai" },
  { label: "Riwayat Arsip Kelas", tab: "arsip" },
];

async function openShortcut(page: Page, fixture: DashboardShortcutFixture, label: string) {
  await page.goto("/dashboard", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: label }).click();

  const dialog = page.getByRole("dialog");

  await expect(dialog.getByLabel("Semester")).toHaveValue(fixture.newerSemesterId);
  await expect(
    dialog.getByRole("listbox", { name: "Pilihan kelas" }).getByRole("option"),
  ).toHaveCount(25);

  return dialog;
}

function classOptions(dialog: Locator): Locator {
  return dialog.getByRole("listbox", { name: "Pilihan kelas" }).getByRole("option");
}

async function selectTargetClass(
  page: Page,
  dialog: Locator,
  fixture: DashboardShortcutFixture,
  useKeyboard: boolean,
) {
  const search = dialog.getByRole("combobox", { name: /Kelas dan angkatan/ });

  await search.fill(String(fixture.targetCohortYear));
  await expect(dialog.getByRole("status")).toHaveText("1 kelas ditemukan.");
  await expect(classOptions(dialog).filter({ hasText: "TARGET" })).toBeVisible();

  if (useKeyboard) {
    await search.focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
  } else {
    await classOptions(dialog).filter({ hasText: "TARGET" }).click();
  }

  await expect(search).toHaveValue(/TARGET/);
  await expect(dialog.getByRole("button", { name: "Buka tab" })).toBeEnabled();
}

test("AC-UI-001.04 selects the active semester, clears stale choices, and cancels the picker", async ({
  page,
}) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);

  await signInAsQaAdmin(page);
  const environment = readArchiveTestEnvironment();
  const fixture = await seedDashboardShortcutFixture(environment);

  try {
    const dialog = await openShortcut(page, fixture, "Daftar Hadir Kuliah (DHK)");
    await expect(dialog.getByLabel("Program studi")).toContainText(
      `Prodi Shortcut ${fixture.suffix}`,
    );
    await expect(dialog.getByLabel("Mata kuliah")).toContainText(`MK Shortcut ${fixture.suffix}`);
    await expect(dialog.getByRole("status")).toContainText(
      "Menampilkan 25 dari 30 kelas. Persempit filter atau kata kunci.",
    );
    await captureClassShortcutState(page, "picker-open");

    await selectTargetClass(page, dialog, fixture, true);

    await dialog.getByLabel("Semester").selectOption(fixture.olderSemesterId);
    await expect(dialog.getByRole("button", { name: "Buka tab" })).toBeDisabled();
    await expect(dialog.getByLabel("Program studi")).toHaveValue("");
    await expect(dialog.getByLabel("Mata kuliah")).toHaveValue("");

    await dialog.getByLabel("Semester").selectOption(fixture.newerSemesterId);
    await expect(dialog.getByRole("button", { name: "Buka tab" })).toBeDisabled();

    const search = dialog.getByRole("combobox", { name: /Kelas dan angkatan/ });
    await search.fill("NO-SUCH-CLASS");
    await expect(dialog.getByRole("status")).toHaveText(
      "Tidak ada kelas yang cocok. Ubah filter atau kata kunci.",
    );
    await expect(dialog.getByRole("button", { name: "Buka tab" })).toBeDisabled();
    await captureClassShortcutState(page, "picker-empty");

    const trigger = page.getByRole("button", { name: "Daftar Hadir Kuliah (DHK)" });
    await dialog.getByRole("button", { name: "Batal" }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  } finally {
    await cleanupDashboardShortcutFixture(environment, fixture);
  }
});

test("AC-UI-001.04 opens DHK, DHUN, Input Nilai, and Riwayat Arsip for the selected class", async ({
  page,
}) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);

  await signInAsQaAdmin(page);
  const environment = readArchiveTestEnvironment();
  const fixture = await seedDashboardShortcutFixture(environment);

  try {
    for (const { label, tab } of shortcuts) {
      const dialog = await openShortcut(page, fixture, label);
      await selectTargetClass(page, dialog, fixture, false);
      await captureClassShortcutState(page, `picker-${tab}`);

      const destination = new RegExp(`/kelas/${fixture.targetClassId}/${tab}$`);
      await Promise.all([
        page.waitForURL(destination),
        dialog.getByRole("button", { name: "Buka tab" }).click(),
      ]);
      await expect(page).toHaveURL(destination);
    }
  } finally {
    await cleanupDashboardShortcutFixture(environment, fixture);
  }
});

test("AC-UI-001.04 explains a picker read failure and recovers through Coba lagi", async ({
  page,
}) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);

  await signInAsQaAdmin(page);
  const environment: ArchiveTestEnvironment = readArchiveTestEnvironment();
  const fixture = await seedDashboardShortcutFixture(environment);
  let restoreRead = async (): Promise<void> => undefined;

  try {
    await page.goto("/dashboard", { waitUntil: "networkidle" });
    restoreRead = await denyClassPickerRead(environment);
    await page.getByRole("button", { name: "Input Nilai" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("alert")).toContainText(
      "Data kelas belum dapat diproses. Coba lagi.",
    );
    await expect(dialog.getByRole("button", { name: "Buka tab" })).toBeDisabled();
    await captureClassShortcutState(page, "picker-error");

    await restoreRead();
    await dialog.getByRole("button", { name: "Coba lagi" }).click();

    await expect(dialog.getByRole("alert")).toHaveCount(0);
    await expect(dialog.getByRole("status")).toContainText("Menampilkan 25 dari 30 kelas.");
    await dialog.getByRole("combobox", { name: /Kelas dan angkatan/ }).focus();
    await expect(classOptions(dialog)).toHaveCount(25);
    await expect(dialog.getByRole("button", { name: "Buka tab" })).toBeDisabled();
  } finally {
    await restoreRead();
    await cleanupDashboardShortcutFixture(environment, fixture);
  }
});
