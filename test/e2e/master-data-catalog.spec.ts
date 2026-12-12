import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { qaAdminEnvironment, signInAsQaAdmin } from "./fixtures/qa-admin";

type CatalogFixture = {
  courseId: string;
  programId: string;
  semesterId: string;
};

type ContrastSample = {
  background: string;
  color: string;
  fontSize: string;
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

function luminance(value: string): number {
  const { blue, green, red } = parseRgb(value);

  return 0.2126 * linearChannel(red) + 0.7152 * linearChannel(green) + 0.0722 * linearChannel(blue);
}

function contrastRatio(color: string, background: string): number {
  const foregroundLuminance = luminance(color);
  const backgroundLuminance = luminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);

  return (lighter + 0.05) / (darker + 0.05);
}

async function createCatalogFixture(administratorId: string): Promise<CatalogFixture> {
  const environment = qaAdminEnvironment();
  const database = postgres(environment.DATABASE_URL, { max: 1 });
  const suffix = randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();
  const startYear = 3000 + (Number.parseInt(suffix.slice(0, 3), 16) % 900);

  const fixture: CatalogFixture = {
    courseId: randomUUID(),
    programId: randomUUID(),
    semesterId: randomUUID(),
  };

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (
          ${fixture.programId}, ${`EVC-${suffix}`}, ${`Program Studi Kontras ${suffix}`}, 'S2', 30
        )
      `;
      await transaction`
        INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester, is_active)
        VALUES (${fixture.semesterId}, ${startYear}, ${startYear + 1}, 'Genap', false)
      `;
      await transaction`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES (
          ${fixture.courseId}, ${`EVC-${suffix}`}, ${`Mata Kuliah Kontras ${suffix}`},
          ${fixture.programId}
        )
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }

  return fixture;
}

async function removeCatalogFixture(
  administratorId: string,
  fixture: CatalogFixture,
): Promise<void> {
  const environment = qaAdminEnvironment();
  const database = postgres(environment.DATABASE_URL, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
      await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;
      await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

test("AC-UI-001.05 keeps catalog table headings at 4.5:1 contrast", async ({ page }) => {
  test.setTimeout(90_000);

  const session = await signInAsQaAdmin(page);
  const fixture = await createCatalogFixture(session.user.id);

  try {
    await page.setViewportSize({ width: 390, height: 900 });

    const routes = [
      "/master-data/program-studi",
      "/master-data/tahun-ajaran",
      "/master-data/mata-kuliah",
    ];

    for (const route of routes) {
      await page.goto(route, { waitUntil: "networkidle" });

      const sample = await page
        .locator("thead th")
        .first()
        .evaluate((element) => {
          const style = getComputedStyle(element);

          return {
            background: style.backgroundColor,
            color: style.color,
            fontSize: style.fontSize,
          } satisfies ContrastSample;
        });

      expect(sample.fontSize, `${route} heading font size`).toBe("9px");
      expect(
        contrastRatio(sample.color, sample.background),
        `${route} heading contrast ${sample.color} on ${sample.background}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  } finally {
    await removeCatalogFixture(session.user.id, fixture);
  }
});
