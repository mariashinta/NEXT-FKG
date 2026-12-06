import { mkdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import {
  cleanupClassLecturerAssignmentsFixture,
  createClassLecturerAssignmentsFixture,
  setFixtureLecturerActive,
} from "./fixtures/class-lecturer-assignments";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

async function captureState(page: Page, name: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S2-06-${name}.png`, fullPage: true });
}

test("AC-KL-003.01 AC-MD-006.01 assigns and replaces a filtered active PJMK", async ({ page }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  const fixture = await createClassLecturerAssignmentsFixture(config.DATABASE_URL, session.user.id);

  try {
    await page.goto(`/kelas/${fixture.classId}/dosen`, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Penugasan Dosen" })).toBeVisible();

    const pjmkFilter = page.getByRole("combobox", { name: "Filter departemen PJMK" });
    const pjmkSelect = page.getByRole("combobox", { name: "Pilih dosen PJMK" });

    await pjmkFilter.selectOption(fixture.lecturers.pjmk.department);
    await expect(pjmkSelect.getByRole("option", { name: /Dosen PJMK/ })).toHaveCount(1);
    await expect(pjmkSelect.getByRole("option", { name: /Dosen Pengganti/ })).toHaveCount(0);
    await expect(pjmkSelect.getByRole("option", { name: /Dosen Nonaktif/ })).toHaveCount(0);
    await captureState(page, "pjmk-department-filter");

    await pjmkSelect.selectOption(fixture.lecturers.pjmk.id);
    await setFixtureLecturerActive(
      config.DATABASE_URL,
      session.user.id,
      fixture.lecturers.pjmk.id,
      false,
    );
    await page.getByRole("button", { name: "Simpan penugasan" }).click();
    await expect(page.locator('p[role="alert"]')).toContainText(
      "Dosen nonaktif tidak dapat ditugaskan.",
    );
    await expect(pjmkSelect).toHaveValue(fixture.lecturers.pjmk.id);
    await captureState(page, "inactive-pjmk-refused");

    await setFixtureLecturerActive(
      config.DATABASE_URL,
      session.user.id,
      fixture.lecturers.pjmk.id,
      true,
    );
    await page.getByRole("button", { name: "Simpan penugasan" }).click();
    const pjmkSection = page.getByRole("region", { name: "Penanggung Jawab Mata Kuliah (PJMK)" });
    await expect(pjmkSection.locator("div.rounded-xl")).toContainText(fixture.lecturers.pjmk.name);
    await page.reload({ waitUntil: "networkidle" });
    await expect(
      page
        .getByRole("region", { name: "Penanggung Jawab Mata Kuliah (PJMK)" })
        .locator("div.rounded-xl"),
    ).toContainText(fixture.lecturers.pjmk.name);
    await captureState(page, "pjmk-saved");

    await pjmkFilter.selectOption(fixture.lecturers.replacement.department);
    await expect(pjmkSelect.getByRole("option", { name: /Dosen Pengganti/ })).toHaveCount(1);
    await expect(pjmkSelect.getByRole("option", { name: /Dosen PJMK/ })).toHaveCount(0);
    await pjmkSelect.selectOption(fixture.lecturers.replacement.id);
    await page.getByRole("button", { name: "Simpan penugasan" }).click();
    await expect(pjmkSection.locator("div.rounded-xl")).toContainText(
      fixture.lecturers.replacement.name,
    );
    await expect(pjmkSection).not.toContainText(fixture.lecturers.pjmk.name);
    await page.reload({ waitUntil: "networkidle" });
    await expect(
      page
        .getByRole("region", { name: "Penanggung Jawab Mata Kuliah (PJMK)" })
        .locator("div.rounded-xl"),
    ).toContainText(fixture.lecturers.replacement.name);
    await captureState(page, "pjmk-replaced");
  } finally {
    await cleanupClassLecturerAssignmentsFixture(config.DATABASE_URL, session.user.id, fixture);
  }
});

test("AC-KL-003.02 AC-KL-003.03 AC-KL-003.04 AC-KL-003.05 persists the Pengampu team", async ({
  page,
}) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  const fixture = await createClassLecturerAssignmentsFixture(config.DATABASE_URL, session.user.id);

  try {
    await page.goto(`/kelas/${fixture.classId}/dosen`, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Penugasan Dosen" })).toBeVisible();

    await page.getByRole("button", { name: "Tambah Dosen Pengampu" }).click();
    const dialog = page.getByRole("dialog", { name: "Tambah Dosen Pengampu" });
    const addButton = dialog.getByRole("button", { name: "Tambahkan pilihan" });
    await expect(addButton).toBeDisabled();
    await captureState(page, "pengampu-empty-selection");

    const departmentFilter = dialog.getByRole("combobox", {
      name: "Filter departemen pengampu",
    });

    await departmentFilter.selectOption(fixture.lecturers.pengampuOne.department);
    const lecturerChoices = dialog.getByRole("list", { name: "Pilihan dosen pengampu" });
    await expect(lecturerChoices).toContainText(fixture.lecturers.replacement.name);
    await expect(lecturerChoices).toContainText(fixture.lecturers.pengampuOne.name);
    await expect(lecturerChoices).toContainText(fixture.lecturers.pengampuTwo.name);
    await expect(lecturerChoices).not.toContainText(fixture.lecturers.inactive.name);
    await captureState(page, "pengampu-department-filter");

    await dialog
      .getByRole("checkbox", { name: new RegExp(fixture.lecturers.pengampuOne.name) })
      .check();
    await dialog
      .getByRole("checkbox", { name: new RegExp(fixture.lecturers.pengampuTwo.name) })
      .check();
    await expect(addButton).toBeEnabled();
    await addButton.click();
    await expect(dialog).toBeHidden();

    const pengampuSection = page.getByRole("region", { name: "Dosen Pengampu" });
    await expect(pengampuSection).toContainText(fixture.lecturers.pengampuOne.name);
    await expect(pengampuSection).toContainText(fixture.lecturers.pengampuTwo.name);
    await expect(pengampuSection).toContainText(
      "Dosen pengampu otomatis bertindak sebagai dosen penguji.",
    );
    await expect(page.getByRole("heading", { name: "Dosen Penguji" })).toHaveCount(0);
    await expect(page.getByText("2 dosen", { exact: true })).toBeVisible();
    await captureState(page, "pengampu-assigned");

    await page
      .getByRole("button", {
        name: `Hapus ${fixture.lecturers.pengampuOne.name} dari penugasan`,
      })
      .click();
    await expect(pengampuSection).not.toContainText(fixture.lecturers.pengampuOne.name);
    await expect(pengampuSection).toContainText(fixture.lecturers.pengampuTwo.name);
    await expect(page.getByText("1 dosen", { exact: true })).toBeVisible();
    await page.reload({ waitUntil: "networkidle" });

    const refreshedSection = page.getByRole("region", { name: "Dosen Pengampu" });
    await expect(refreshedSection).not.toContainText(fixture.lecturers.pengampuOne.name);
    await expect(refreshedSection).toContainText(fixture.lecturers.pengampuTwo.name);
    await expect(page.getByText("1 dosen", { exact: true })).toBeVisible();
    await captureState(page, "pengampu-latest-after-reload");
  } finally {
    await cleanupClassLecturerAssignmentsFixture(config.DATABASE_URL, session.user.id, fixture);
  }
});
