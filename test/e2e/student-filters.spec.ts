import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

type StudentFilterFixture = {
  activeNim: string;
  cohortYear: number;
  cutiNim: string;
  lulusNim: string;
  otherProgramId: string;
  programId: string;
};

type Rgb = { blue: number; green: number; red: number };

function parseRgb(value: string): Rgb {
  const match = /^rgb\((\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\)$/.exec(value);

  if (!match) throw new Error(`Expected opaque 8-bit RGB, received ${value}`);

  const [, red, green, blue] = match;

  return { blue: Number(blue), green: Number(green), red: Number(red) };
}

function linearChannel(value: number): number {
  const normalized = value / 255;

  return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function contrastRatio(color: string, background: string): number {
  const foreground = parseRgb(color);
  const backdrop = parseRgb(background);

  const foregroundLuminance =
    0.2126 * linearChannel(foreground.red) +
    0.7152 * linearChannel(foreground.green) +
    0.0722 * linearChannel(foreground.blue);

  const backdropLuminance =
    0.2126 * linearChannel(backdrop.red) +
    0.7152 * linearChannel(backdrop.green) +
    0.0722 * linearChannel(backdrop.blue);

  const lighter = Math.max(foregroundLuminance, backdropLuminance);
  const darker = Math.min(foregroundLuminance, backdropLuminance);

  return (lighter + 0.05) / (darker + 0.05);
}

function createFixture(): StudentFilterFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const nimPrefix = `E2ESF${suffix}`;

  return {
    activeNim: `${nimPrefix}00`,
    cohortYear: new Date().getFullYear(),
    cutiNim: `${nimPrefix}01`,
    lulusNim: `${nimPrefix}02`,
    otherProgramId: randomUUID(),
    programId: randomUUID(),
  };
}

async function seedFixture(administratorId: string, fixture: StudentFilterFixture): Promise<void> {
  const database = postgres(qaAdminEnvironment().DATABASE_URL, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (
          ${fixture.programId}, ${`E2ESF-${fixture.programId.slice(0, 8)}`},
          'Program Filter Mahasiswa', 'S2', 30
        ), (
          ${fixture.otherProgramId}, ${`E2ESF-${fixture.otherProgramId.slice(0, 8)}`},
          'Program Filter Pembanding', 'S2', 30
        )
      `;
      await transaction`
        INSERT INTO academic.mahasiswa (nim, nama, angkatan, program_studi_id, status)
        VALUES
          (${fixture.activeNim}, 'Mahasiswa Aktif', ${fixture.cohortYear}, ${fixture.programId}, 'aktif'),
          (${fixture.cutiNim}, 'Mahasiswa Cuti', ${fixture.cohortYear}, ${fixture.programId}, 'cuti'),
          (${fixture.lulusNim}, 'Mahasiswa Lulus', ${fixture.cohortYear}, ${fixture.otherProgramId}, 'lulus')
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

async function cleanupFixture(
  administratorId: string,
  fixture: StudentFilterFixture,
): Promise<void> {
  const database = postgres(qaAdminEnvironment().DATABASE_URL, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`
        DELETE FROM academic.mahasiswa
        WHERE program_studi_id IN (${fixture.programId}, ${fixture.otherProgramId})
      `;
      await transaction`
        DELETE FROM academic.program_studi
        WHERE id IN (${fixture.programId}, ${fixture.otherProgramId})
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

test("AC-UI-001.06 keeps filters on invalid pages, submits both filters, keeps the saved row, and keeps the Lulus badge readable", async ({
  page,
}) => {
  test.setTimeout(120_000);

  const session = await signInAsQaAdmin(page);
  const fixture = createFixture();

  try {
    await seedFixture(session.user.id, fixture);

    await page.goto(
      `/master-data/mahasiswa?page=1.5&search=${fixture.activeNim}&programId=${fixture.programId}&status=aktif`,
      { waitUntil: "networkidle" },
    );
    await expect(page.getByRole("combobox", { name: "Filter program studi" })).toHaveValue(
      fixture.programId,
    );
    await expect(page.getByRole("combobox", { name: "Filter status" })).toHaveValue("aktif");
    await expect(page.getByRole("searchbox", { name: "Cari NIM atau nama mahasiswa" })).toHaveValue(
      fixture.activeNim,
    );
    const activeRow = page.getByRole("row", { name: new RegExp(fixture.activeNim) });

    await expect(activeRow).toBeVisible();

    const fixturePrefix = fixture.activeNim.slice(0, -2);
    const otherProgramRow = page.getByRole("row", { name: new RegExp(fixture.lulusNim) });

    await page.goto(`/master-data/mahasiswa?search=${fixturePrefix}`, { waitUntil: "networkidle" });
    await expect(otherProgramRow).toBeVisible();
    await page
      .getByRole("combobox", { name: "Filter program studi" })
      .selectOption(fixture.programId);
    await expect(page).toHaveURL(new RegExp(`programId=${fixture.programId}`));
    await expect(activeRow).toBeVisible();
    await expect(otherProgramRow).toHaveCount(0);

    await page.goto("/master-data/mahasiswa", { waitUntil: "networkidle" });
    await page.getByRole("combobox", { name: "Filter status" }).selectOption("cuti");
    await expect(page).toHaveURL(/status=cuti/);
    await expect(page.getByRole("row", { name: new RegExp(fixture.cutiNim) })).toBeVisible();
    await expect(activeRow).toHaveCount(0);

    await page.goto("/master-data/mahasiswa", { waitUntil: "networkidle" });

    const searchButton = page.getByRole("button", { name: "Cari", exact: true });

    await expect(searchButton).toBeVisible();

    const searchButtonBox = await searchButton.boundingBox();

    expect(searchButtonBox?.width ?? 0).toBeGreaterThan(20);
    expect(searchButtonBox?.height ?? 0).toBeGreaterThan(20);
    await page.getByRole("combobox", { name: "Filter status" }).focus();
    await page.keyboard.press("Tab");
    await expect(searchButton).toBeFocused();
    await page
      .getByRole("searchbox", { name: "Cari NIM atau nama mahasiswa" })
      .fill(fixture.activeNim);
    await searchButton.click();
    await expect(page).toHaveURL(new RegExp(`search=${fixture.activeNim}`));
    await expect(activeRow).toBeVisible();

    await page.goto(
      `/master-data/mahasiswa?search=${fixture.activeNim}&programId=${fixture.programId}&status=aktif`,
      { waitUntil: "networkidle" },
    );
    await page.getByRole("button", { name: `Ubah ${fixture.activeNim}` }).click();
    await page.getByLabel("Status", { exact: true }).selectOption("cuti");
    await page.getByRole("button", { name: "Simpan mahasiswa" }).click();
    await expect(page).toHaveURL(new RegExp(`search=${fixture.activeNim}`));
    await expect(page).not.toHaveURL(/status=aktif/);
    await expect(
      page.getByRole("row", { name: new RegExp(`${fixture.activeNim}.*Cuti`) }),
    ).toBeVisible();

    await page.goto(`/master-data/mahasiswa?search=${fixture.lulusNim}`, {
      waitUntil: "networkidle",
    });

    const sample = await page
      .getByRole("row", { name: new RegExp(fixture.lulusNim) })
      .getByText("Lulus", { exact: true })
      .evaluate((element) => {
        const style = getComputedStyle(element);

        return { background: style.backgroundColor, color: style.color };
      });

    expect(
      contrastRatio(sample.color, sample.background),
      `Lulus badge contrast ${sample.color} on ${sample.background}`,
    ).toBeGreaterThanOrEqual(4.5);
  } finally {
    await cleanupFixture(session.user.id, fixture);
  }
});
