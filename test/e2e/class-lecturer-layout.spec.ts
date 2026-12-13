import { expect, test } from "@playwright/test";
import {
  cleanupClassLecturerAssignmentsFixture,
  createClassLecturerAssignmentsFixture,
} from "./fixtures/class-lecturer-assignments";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";
import { captureScreenshot, expectNoPageOverflow } from "./fixtures/screenshot-capture";

test("AC-UI-001.09 aligns the lecturer assignment tab at 1440, 900, and 390 px", async ({
  page,
}) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const config = qaAdminEnvironment();
  const fixture = await createClassLecturerAssignmentsFixture(config.DATABASE_URL, session.user.id);

  try {
    for (const width of [1440, 900, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/kelas/${fixture.classId}/dosen`, { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle");

      await captureScreenshot(page, `dosen-${width}`);
      await expectNoPageOverflow(page);
      await expect(page.getByRole("heading", { name: "Penugasan Dosen" })).toBeVisible();
      await expect(page.getByText(`Kelas / ${fixture.className}`)).toBeVisible();
      await expect(
        page
          .getByRole("navigation", { name: "Navigasi detail kelas" })
          .getByRole("link", { name: "Dosen" }),
      ).toHaveAttribute("aria-current", "page");
      await expect(page.getByRole("button", { name: "Ubah informasi" })).toBeVisible();
      await expect(page.getByText("Batas 1 PJMK per kelas.")).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Penanggung Jawab Mata Kuliah (PJMK)" }),
      ).toBeVisible();
      await expect(page.getByRole("region", { name: "Dosen Pengampu" })).toBeVisible();
      await expect(page.getByRole("region", { name: "Ringkasan penugasan kelas" })).toBeVisible();

      const pjmkBox = await page
        .getByRole("region", { name: "Penanggung Jawab Mata Kuliah (PJMK)" })
        .boundingBox();

      const pengampuBox = await page.getByRole("region", { name: "Dosen Pengampu" }).boundingBox();

      expect(pjmkBox).not.toBeNull();
      expect(pengampuBox).not.toBeNull();

      if (!pjmkBox || !pengampuBox) throw new Error("Panels must be measurable.");

      if (width >= 761) {
        expect(Math.abs(pjmkBox.y - pengampuBox.y)).toBeLessThan(4);
        expect(pjmkBox.x).toBeLessThan(pengampuBox.x);
      } else {
        expect(pengampuBox.y).toBeGreaterThan(pjmkBox.y + 20);
        expect(Math.abs(pjmkBox.x - pengampuBox.x)).toBeLessThan(2);
      }
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/kelas/${fixture.classId}/dosen`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Tambah pengampu" }).click();

    const dialog = page.getByRole("dialog", { name: "Tambah Dosen Pengampu" });

    await expect(dialog.getByLabel("Filter departemen pengampu")).toBeVisible();
    await expect(dialog.getByRole("list", { name: "Pilihan dosen pengampu" })).toBeVisible();
    await captureScreenshot(page, "dosen-dialog-1440");
    await page.setViewportSize({ width: 390, height: 900 });
    await captureScreenshot(page, "dosen-dialog-390");
    await dialog.getByRole("button", { name: "Batal" }).click();

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByLabel("Pilih dosen PJMK").selectOption(fixture.lecturers.pjmk.id);
    await page.getByRole("button", { name: "Simpan penugasan" }).click();

    const pjmkSection = page.getByRole("region", {
      name: "Penanggung Jawab Mata Kuliah (PJMK)",
    });

    await expect(pjmkSection.getByText(fixture.lecturers.pjmk.name, { exact: true })).toBeVisible();
    await expect(page.getByText("1 dari 1")).toBeVisible();

    await page.getByRole("button", { name: "Tambah pengampu" }).click();

    const assignmentDialog = page.getByRole("dialog", { name: "Tambah Dosen Pengampu" });

    await assignmentDialog
      .getByRole("checkbox", { name: new RegExp(fixture.lecturers.pengampuOne.name) })
      .check();
    await assignmentDialog
      .getByRole("checkbox", { name: new RegExp(fixture.lecturers.pengampuTwo.name) })
      .check();
    await assignmentDialog.getByRole("button", { name: "Tambahkan pilihan" }).click();

    const pengampuSection = page.getByRole("region", { name: "Dosen Pengampu" });

    await expect(pengampuSection).toContainText(fixture.lecturers.pengampuOne.name);
    await expect(pengampuSection).toContainText(fixture.lecturers.pengampuTwo.name);
    await expect(page.getByText("2 dosen", { exact: true })).toBeVisible();
    await captureScreenshot(page, "dosen-assigned-1440");

    await page.setViewportSize({ width: 390, height: 900 });
    await captureScreenshot(page, "dosen-assigned-390");
    await page.getByRole("button", { name: "Tambah pengampu" }).focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("button", { name: "Tambah pengampu" })).toBeFocused();
    await captureScreenshot(page, "dosen-focus-390");
  } finally {
    await cleanupClassLecturerAssignmentsFixture(config.DATABASE_URL, session.user.id, fixture);
  }
});
