import { expect, test } from "@playwright/test";
import postgres from "postgres";
import {
  cleanupRosterFixture,
  createRosterFixture,
  seedRosterFixture,
} from "./fixtures/class-roster";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

test("AC-KL-002 manages class roster enrollment, filters, conflicts, and removal", async ({
  page,
}) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);

  const session = await signInAsQaAdmin(page);
  const administratorId = session.user.id;
  const environment = qaAdminEnvironment();
  const database = postgres(environment.DATABASE_URL, { max: 1 });
  const fixture = createRosterFixture();

  try {
    await seedRosterFixture(database, administratorId, fixture);
    await page.goto(`/kelas/${fixture.classId}/mahasiswa`, { waitUntil: "networkidle" });

    await expect(page.getByRole("heading", { name: "Mahasiswa Peserta" })).toBeVisible();
    await expect(page.getByText(`Kelas / ${fixture.className}`)).toBeVisible();
    await expect(page.getByText("1 dari 30 mahasiswa")).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(fixture.existing.nim) })).toBeVisible();

    await page.getByRole("button", { name: "Tambah peserta" }).click();
    const dialog = page.getByRole("dialog", { name: "Pilih mahasiswa" });

    await expect(dialog.getByLabel("Cari mahasiswa")).toBeVisible();

    const raceCheckbox = dialog.getByRole("checkbox", {
      name: `${fixture.race.nim} — ${fixture.race.name}`,
    });

    await expect(raceCheckbox).toBeVisible({ timeout: 15_000 });
    await expect(dialog.getByText(fixture.filtered.name, { exact: true })).toHaveCount(0);

    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`
        INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id)
        VALUES (${fixture.classId}, ${fixture.race.id})
      `;
    });
    await raceCheckbox.check();
    await dialog.getByRole("button", { name: "Simpan pilihan" }).click();
    await expect(dialog.getByRole("alert")).toContainText(
      "Mahasiswa terpilih sudah terdaftar di kelas. Muat ulang roster.",
    );
    const rosterReload = page.waitForNavigation({ waitUntil: "networkidle" });
    await dialog.getByRole("button", { name: "Muat ulang roster" }).click();
    await rosterReload;
    await expect(page.getByText("2 dari 30 mahasiswa")).toBeVisible();

    await page.getByRole("button", { name: "Tambah peserta" }).click();
    const nextDialog = page.getByRole("dialog", { name: "Pilih mahasiswa" });
    await nextDialog
      .getByRole("checkbox", { name: `${fixture.selected.nim} — ${fixture.selected.name}` })
      .check();
    await nextDialog.getByRole("button", { name: "Simpan pilihan" }).click();
    await expect(page.getByText("3 dari 30 mahasiswa")).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(fixture.selected.nim) })).toBeVisible();

    await page.getByRole("button", { name: "Tambah peserta" }).click();
    const filterDialog = page.getByRole("dialog", { name: "Pilih mahasiswa" });
    await filterDialog.getByLabel("Program Studi").selectOption(fixture.otherProgramId);
    await filterDialog.getByLabel("Tahun Angkatan").fill(String(fixture.otherYear));
    await filterDialog.getByRole("button", { name: "Terapkan filter" }).click();
    await expect(
      filterDialog.getByRole("checkbox", {
        name: `${fixture.filtered.nim} — ${fixture.filtered.name}`,
      }),
    ).toBeVisible();
    await expect(filterDialog.getByText(fixture.selected.name, { exact: true })).toHaveCount(0);
    await filterDialog.getByRole("button", { name: "Batal" }).click();

    for (const student of [fixture.selected, fixture.existing, fixture.race]) {
      const row = page.getByRole("row", { name: new RegExp(student.nim) });
      await row
        .getByRole("button", { name: `Hapus ${student.name} (${student.nim}) dari kelas` })
        .click();
      const confirmation = page.getByRole("dialog", { name: "Hapus peserta dari kelas" });
      await expect(confirmation).toContainText(student.name);
      await confirmation.getByRole("button", { name: "Hapus dari kelas" }).click();
    }

    await expect(page.getByText("0 dari 30 mahasiswa")).toBeVisible();
    await expect(page.getByText("Belum ada peserta kelas.")).toBeVisible();
  } finally {
    await cleanupRosterFixture(database, administratorId, fixture);
    await database.end({ timeout: 5 });
  }
});
