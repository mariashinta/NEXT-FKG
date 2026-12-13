import { expect, test } from "@playwright/test";
import postgres from "postgres";
import {
  cleanupRosterFixture,
  createRosterFixture,
  seedRosterFixture,
} from "./fixtures/class-roster";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";
import { captureScreenshot, expectNoPageOverflow } from "./fixtures/screenshot-capture";

test("AC-UI-001.09 aligns the participant tab with the mockup at 1440, 900, and 390 px", async ({
  page,
}) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const administratorId = session.user.id;
  const config = qaAdminEnvironment();
  const database = postgres(config.DATABASE_URL, { max: 1 });
  const fixture = createRosterFixture();

  try {
    await seedRosterFixture(database, administratorId, fixture);

    for (const width of [1440, 900, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/kelas/${fixture.classId}/mahasiswa`, { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle");

      await captureScreenshot(page, `peserta-${width}`);
      await expectNoPageOverflow(page);
      await expect(page.getByRole("heading", { name: "Mahasiswa Peserta" })).toBeVisible();
      await expect(page.getByText(`Kelas / ${fixture.className}`)).toBeVisible();
      await expect(
        page
          .getByRole("navigation", { name: "Navigasi detail kelas" })
          .getByRole("link", { name: "Mahasiswa" }),
      ).toHaveAttribute("aria-current", "page");
      await expect(page.getByText("1 dari 30 mahasiswa")).toBeVisible();
      await expect(page.getByRole("button", { name: "Ubah informasi" })).toBeVisible();
      await expect(page.getByRole("searchbox", { name: "Cari nama atau NIM" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Muat ulang" })).toBeVisible();

      const rosterTable = page.getByRole("table", { name: "Daftar peserta kelas" });

      expect(await rosterTable.getByRole("columnheader").allTextContents()).toEqual([
        "NIM",
        "Nama mahasiswa",
        "Program studi",
        "Angkatan",
        "Status",
        "Aksi",
      ]);

      const participantRow = rosterTable.getByRole("row", {
        name: new RegExp(fixture.existing.nim),
      });

      await expect(participantRow).toContainText(`Program Roster ${fixture.programCode}`);
      await expect(participantRow).toContainText(String(fixture.currentYear));
      await expect(participantRow).toContainText("Aktif");
    }

    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(`/kelas/${fixture.classId}/mahasiswa`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");

    const search = page.getByRole("searchbox", { name: "Cari nama atau NIM" });

    await search.fill("tidak-ada");
    await expect(page.getByText("Tidak ada peserta yang cocok dengan pencarian.")).toBeVisible();
    await captureScreenshot(page, "peserta-search-empty-390");
    await page.getByRole("button", { name: "Hapus pencarian" }).click();
    await expect(page.getByRole("row", { name: new RegExp(fixture.existing.nim) })).toBeVisible();
    await search.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(search).toBeFocused();
    await captureScreenshot(page, "peserta-focus-390");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: "Tambah peserta" }).click();

    const dialog = page.getByRole("dialog", { name: "Pilih mahasiswa" });

    await expect(dialog.getByLabel("Cari mahasiswa")).toBeVisible();
    await expect(dialog.getByLabel("Program Studi")).toBeVisible();
    await expect(dialog.getByLabel("Tahun Angkatan")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Terapkan filter" })).toBeVisible();
    await expect(dialog.getByRole("table", { name: "Pilihan mahasiswa" })).toBeVisible();
    await dialog.getByLabel("Program Studi").selectOption("");
    await dialog.getByLabel("Tahun Angkatan").fill("");
    await dialog.getByLabel("Cari mahasiswa").fill(fixture.filtered.nim);
    await dialog.getByRole("button", { name: "Terapkan filter" }).click();
    await expect(
      dialog.getByRole("checkbox", {
        name: `${fixture.filtered.nim} — ${fixture.filtered.name}`,
      }),
    ).toBeVisible();
    await captureScreenshot(page, "peserta-dialog-1440");

    await page.setViewportSize({ width: 390, height: 900 });
    await captureScreenshot(page, "peserta-dialog-390");
    await dialog.getByLabel("Cari mahasiswa").fill("");
    await dialog.getByLabel("Tahun Angkatan").fill("2001");
    await dialog.getByRole("button", { name: "Terapkan filter" }).click();
    await expect(dialog.getByText("Tidak ada mahasiswa yang sesuai dengan filter.")).toBeVisible();
    await captureScreenshot(page, "peserta-dialog-empty-390");
    await dialog.getByRole("button", { name: "Batal" }).click();

    const row = page.getByRole("row", { name: new RegExp(fixture.existing.nim) });

    await row
      .getByRole("button", {
        name: `Hapus ${fixture.existing.name} (${fixture.existing.nim}) dari kelas`,
      })
      .click();

    const removal = page.getByRole("dialog", { name: "Hapus peserta dari kelas" });

    await expect(removal).toContainText(fixture.existing.name);
    await captureScreenshot(page, "peserta-remove-dialog-390");
    await removal.getByRole("button", { name: "Hapus dari kelas" }).click();
    await expect(page.getByText("0 dari 30 mahasiswa")).toBeVisible();
    await expect(page.getByText("Belum ada peserta kelas.")).toBeVisible();
    await captureScreenshot(page, "peserta-empty-390");
  } finally {
    await cleanupRosterFixture(database, administratorId, fixture);
    await database.end({ timeout: 5 });
  }
});
