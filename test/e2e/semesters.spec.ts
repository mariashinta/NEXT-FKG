import { randomUUID } from "node:crypto";
import { createClient, type Session } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { z } from "zod";

const localAuthEnvironmentSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  QA_SEED_ADMIN_EMAIL: z.email(),
  QA_SEED_ADMIN_PASSWORD: z.string().min(12),
  DATABASE_URL: z.string().url(),
});

type ClassReference = { classId: string; courseId: string; programId: string };

type SemesterPaginationFixture = {
  ids: string[];
  target: { startYear: number; endYear: number; term: "Ganjil" | "Genap" };
};

function environment() {
  return localAuthEnvironmentSchema.parse(process.env);
}

function sessionCookie(session: Session) {
  return {
    name: "next-fkg-auth-token",
    value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
    url: process.env.APP_ORIGIN,
    httpOnly: true,
    sameSite: "Lax" as const,
    secure: false,
  };
}

async function signInAsQaAdmin(page: Page): Promise<Session> {
  const config = environment();

  const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const signIn = await supabase.auth.signInWithPassword({
    email: config.QA_SEED_ADMIN_EMAIL,
    password: config.QA_SEED_ADMIN_PASSWORD,
  });

  expect(signIn.error).toBeNull();

  if (!signIn.data.session) throw new Error("QA Administrator sign-in did not return a session.");
  await page.context().addCookies([sessionCookie(signIn.data.session)]);

  return signIn.data.session;
}

async function createSemester(
  page: Page,
  startYear: number,
  term: "Ganjil" | "Genap",
  active: boolean,
): Promise<void> {
  await page.getByRole("button", { name: "Tambah semester" }).click();
  await page.getByLabel("Tahun mulai").fill(String(startYear));
  await page.getByLabel("Tipe semester").selectOption(term);
  await page.getByLabel("Status awal").selectOption(String(active));
  await page.getByRole("button", { name: "Simpan semester" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.getByRole("status")).toContainText(
    `Semester ${term} ${startYear}/${startYear + 1} berhasil disimpan.`,
  );
}

async function findUnusedStartYear(userId: string): Promise<number> {
  const client = postgres(environment().DATABASE_URL, { max: 1 });

  try {
    return await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;

      for (let attempt = 0; attempt < 20; attempt += 1) {
        const startYear = 1900 + (Number.parseInt(randomUUID().slice(0, 4), 16) % 8000);

        const [existing] = await transaction`
          SELECT id FROM academic.tahun_ajaran WHERE tahun_mulai = ${startYear} LIMIT 1
        `;

        if (!existing) return startYear;
      }

      throw new Error("Could not find an unused semester year for the E2E fixture.");
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}

async function createClassReference(userId: string, startYear: number): Promise<ClassReference> {
  const config = environment();
  const client = postgres(config.DATABASE_URL, { max: 1 });
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
  const fixture = { classId: randomUUID(), courseId: randomUUID(), programId: randomUUID() };

  try {
    await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;

      const [semester] = await transaction`
        SELECT id FROM academic.tahun_ajaran
        WHERE tahun_mulai = ${startYear} AND semester = 'Genap'
      `;

      if (!semester) throw new Error("The semester UI did not persist the selected semester.");

      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (${fixture.programId}, ${`FE${suffix}`}, 'Prodi Fixture', 'S2', 30)
      `;
      await transaction`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES (${fixture.courseId}, ${`MK${suffix}`}, 'Mata Kuliah Fixture', ${fixture.programId})
      `;
      await transaction`
        INSERT INTO academic.kelas (
          id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
        ) VALUES (
          ${fixture.classId}, ${fixture.courseId}, ${semester.id}, ${fixture.programId},
          ${startYear}, ${`Kelas Fixture ${suffix}`}
        )
      `;
    });

    return fixture;
  } finally {
    await client.end({ timeout: 5 });
  }
}

async function expectClassRetained(userId: string, classId: string): Promise<void> {
  const client = postgres(environment().DATABASE_URL, { max: 1 });

  try {
    const [record] = await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;

      return transaction`SELECT id FROM academic.kelas WHERE id = ${classId}`;
    });

    expect(record?.id).toBe(classId);
  } finally {
    await client.end({ timeout: 5 });
  }
}

async function cleanupFixture(
  userId: string,
  startYear: number,
  fixture?: ClassReference,
): Promise<void> {
  const client = postgres(environment().DATABASE_URL, { max: 1 });

  try {
    await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;

      if (fixture) {
        await transaction`DELETE FROM academic.kelas WHERE id = ${fixture.classId}`;
        await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
        await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`;
      }

      await transaction`
        DELETE FROM academic.tahun_ajaran
        WHERE tahun_mulai = ${startYear} AND semester IN ('Ganjil', 'Genap')
      `;
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}

async function createSemesterPaginationFixture(userId: string): Promise<SemesterPaginationFixture> {
  const client = postgres(environment().DATABASE_URL, { max: 1 });

  try {
    return await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;

      const existing = await transaction`
        SELECT DISTINCT tahun_mulai AS "startYear" FROM academic.tahun_ajaran
      `;

      const occupiedYears = new Set(existing.map((row) => Number(row.startYear)));
      const years: number[] = [];
      let startYear = 2500 + (Number.parseInt(randomUUID().slice(0, 4), 16) % 6500);

      while (years.length < 101) {
        if (startYear > 9997) startYear = 1900;

        if (!occupiedYears.has(startYear)) {
          years.push(startYear);
          occupiedYears.add(startYear);
        }

        startYear += 1;
      }

      const ids: string[] = [];

      for (const [index, year] of years.entries()) {
        const id = randomUUID();
        const term = index % 2 === 0 ? "Ganjil" : "Genap";

        await transaction`
          INSERT INTO academic.tahun_ajaran (
            id, tahun_mulai, tahun_selesai, semester, is_active
          ) VALUES (
            ${id}, ${year}, ${year + 1}, ${term}, false
          )
        `;
        ids.push(id);
      }

      const [target] = await transaction`
        SELECT tahun_mulai AS "startYear", tahun_selesai AS "endYear", semester AS term
        FROM academic.tahun_ajaran
        ORDER BY tahun_mulai DESC,
          CASE WHEN semester = 'Ganjil' THEN 0 ELSE 1 END,
          id ASC
        LIMIT 1 OFFSET 100
      `;

      if (!target) throw new Error("Could not find the 101st persisted semester.");

      return {
        ids,
        target: {
          startYear: Number(target.startYear),
          endYear: Number(target.endYear),
          term: target.term,
        },
      };
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}

async function cleanupSemesterPaginationFixture(userId: string, ids: string[]): Promise<void> {
  const client = postgres(environment().DATABASE_URL, { max: 1 });

  try {
    await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;
      await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ANY(${ids}::uuid[])`;
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}

test("AC-MD-002.01 AC-MD-002.02 AC-MD-002.03 AC-MD-002.04 wires semester management to PostgreSQL", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const session = await signInAsQaAdmin(page);
  const startYear = await findUnusedStartYear(session.user.id);
  let fixture: ClassReference | undefined;

  try {
    await page.goto("/master-data/tahun-ajaran");
    await expect(page.getByRole("heading", { exact: true, name: "Semester" })).toBeVisible();

    await createSemester(page, startYear, "Ganjil", true);
    await createSemester(page, startYear, "Genap", false);

    const oddRow = page.getByRole("row", {
      name: new RegExp(`${startYear}/${startYear + 1}.*Ganjil`),
    });

    const evenRow = page.getByRole("row", {
      name: new RegExp(`${startYear}/${startYear + 1}.*Genap`),
    });

    await page
      .getByRole("button", { name: `Aktifkan Semester Genap ${startYear}/${startYear + 1}` })
      .click();
    await expect(oddRow.getByText("Aktif", { exact: true })).toBeVisible();
    await expect(evenRow.getByText("Aktif", { exact: true })).toBeVisible();

    await page.reload();
    await expect(oddRow.getByText("Aktif", { exact: true })).toBeVisible();
    await expect(evenRow.getByText("Aktif", { exact: true })).toBeVisible();

    fixture = await createClassReference(session.user.id, startYear);
    await page
      .getByRole("button", { name: `Hapus Semester Genap ${startYear}/${startYear + 1}` })
      .click();
    await page.getByRole("button", { name: "Konfirmasi hapus" }).click();

    await expect(page.getByRole("dialog")).toContainText(
      "Semester masih memiliki kelas dan tidak dapat dihapus.",
    );
    await expect(evenRow).toContainText("Aktif");
    await expectClassRetained(session.user.id, fixture.classId);

    await page.reload();
    await expect(evenRow).toContainText("Aktif");
  } finally {
    await cleanupFixture(session.user.id, startYear, fixture);
  }
});

test("AC-MD-002.01 lets an administrator edit the 101st persisted semester", async ({ page }) => {
  test.setTimeout(90_000);
  const session = await signInAsQaAdmin(page);
  const fixture = await createSemesterPaginationFixture(session.user.id);

  try {
    await page.goto("/master-data/tahun-ajaran");

    for (let currentPage = 1; currentPage < 5; currentPage += 1) {
      await page.getByRole("link", { name: "Halaman berikutnya" }).click();
      await expect(page).toHaveURL(new RegExp(`[?&]page=${currentPage + 1}(?:&|$)`));
    }

    const targetRow = page.getByRole("row", {
      name: new RegExp(
        `${fixture.target.startYear}/${fixture.target.endYear}.*${fixture.target.term}`,
      ),
    });

    await expect(targetRow).toBeVisible();
    await targetRow.getByRole("button", { name: "Ubah" }).click();
    await expect(page.getByRole("dialog")).toContainText("Ubah semester");
    await expect(page.getByLabel("Tahun mulai")).toHaveValue(String(fixture.target.startYear));
  } finally {
    await cleanupSemesterPaginationFixture(session.user.id, fixture.ids);
  }
});
