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
});

const databaseEnvironmentSchema = z.object({ DATABASE_URL: z.string().url() });

type CourseFixture = {
  classId: string;
  programCode: string;
  programId: string;
  programName: string;
  semesterId: string;
  startYear: number;
};

type CoursePagingFixture = {
  searchCode: string;
  searchName: string;
  savedCourseCode: string;
  savedCourseName: string;
  selectedProgramCode: string;
  selectedProgramId: string;
  suffix: string;
};

function appOrigin(): string {
  const port = process.env.APP_PORT ?? "3000";

  return process.env.APP_ORIGIN ?? `http://127.0.0.1:${port}`;
}

function sessionCookie(session: Session) {
  return {
    name: "next-fkg-auth-token",
    value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
    url: appOrigin(),
    httpOnly: true,
    sameSite: "Lax" as const,
    secure: false,
  };
}

async function signInAsQaAdmin(page: Page): Promise<string> {
  const environment = localAuthEnvironmentSchema.parse(process.env);

  const supabase = createClient(environment.SUPABASE_URL, environment.SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const signIn = await supabase.auth.signInWithPassword({
    email: environment.QA_SEED_ADMIN_EMAIL,
    password: environment.QA_SEED_ADMIN_PASSWORD,
  });

  expect(signIn.error).toBeNull();

  if (!signIn.data.session) throw new Error("QA Administrator sign-in did not return a session.");

  await page.context().addCookies([sessionCookie(signIn.data.session)]);

  return signIn.data.session.user.id;
}

async function createCourseFixture(
  database: ReturnType<typeof postgres>,
  administratorId: string,
): Promise<CourseFixture> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();

  const fixture: CourseFixture = {
    classId: randomUUID(),
    programCode: `PFE-${suffix}`,
    programId: randomUUID(),
    programName: `Program Studi FE ${suffix}`,
    semesterId: randomUUID(),
    startYear: 1900 + (Number.parseInt(suffix.slice(0, 4), 16) % 8000),
  };

  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES (${fixture.programId}, ${fixture.programCode}, ${fixture.programName}, 'S2', 30)
    `;
    await transaction`
      INSERT INTO academic.tahun_ajaran (
        id, tahun_mulai, tahun_selesai, semester, is_active
      ) VALUES (
        ${fixture.semesterId}, ${fixture.startYear}, ${fixture.startYear + 1}, 'Ganjil', false
      )
    `;
  });

  return fixture;
}

async function cleanupCourseFixture(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  fixture: CourseFixture,
): Promise<void> {
  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`DELETE FROM academic.kelas WHERE id = ${fixture.classId}`;
    await transaction`DELETE FROM academic.mata_kuliah WHERE program_studi_id = ${fixture.programId}`;
    await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;
    await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`;
  });
}

async function createCoursePagingFixture(
  database: ReturnType<typeof postgres>,
  administratorId: string,
): Promise<CoursePagingFixture> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();

  const programs = Array.from({ length: 101 }, (_, index) => ({
    id: randomUUID(),
    kode: `0000-PFE-${suffix}-${String(index + 1).padStart(3, "0")}`,
    nama: `Program Studi Paging ${suffix} ${index + 1}`,
  }));

  const selectedProgram = programs[100];

  if (!selectedProgram) throw new Error("Paging fixture did not create the 101st program.");

  const courses = Array.from({ length: 101 }, (_, index) => ({
    id: randomUUID(),
    kode: index < 100 ? `A-${suffix}-${String(index + 1).padStart(3, "0")}` : `Z-${suffix}`,
    nama: `Mata Kuliah Paging ${suffix} ${index + 1}`,
    program_studi_id: selectedProgram.id,
  }));

  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      SELECT id, kode, nama, 'S2', 30
      FROM jsonb_to_recordset(${database.json(programs)}::jsonb) AS fixture(
        id uuid, kode text, nama text
      )
    `;
    await transaction`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      SELECT id, kode, nama, program_studi_id
      FROM jsonb_to_recordset(${database.json(courses)}::jsonb) AS fixture(
        id uuid, kode text, nama text, program_studi_id uuid
      )
    `;
  });

  return {
    searchCode: courses[100]?.kode ?? `Z-${suffix}`,
    searchName: courses[100]?.nama ?? `Mata Kuliah Paging ${suffix} 101`,
    savedCourseCode: `S-${suffix}-SAVED`,
    savedCourseName: `Mata Kuliah Baru ${suffix}`,
    selectedProgramCode: selectedProgram.kode,
    selectedProgramId: selectedProgram.id,
    suffix,
  };
}

async function cleanupCoursePagingFixture(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  fixture: CoursePagingFixture,
): Promise<void> {
  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`
      DELETE FROM academic.mata_kuliah
      WHERE kode LIKE ${`A-${fixture.suffix}-%`}
        OR kode IN (${fixture.searchCode}, ${fixture.savedCourseCode})
    `;
    await transaction`
      DELETE FROM academic.program_studi
      WHERE kode LIKE ${`0000-PFE-${fixture.suffix}-%`}
    `;
  });
}

async function submitCourseSearch(page: Page, value: string): Promise<void> {
  const search = page.getByRole("searchbox", { name: "Cari kode atau nama mata kuliah" });

  await search.fill(value);
  await Promise.all([
    page.waitForURL((url) => url.searchParams.get("search") === value),
    search.press("Enter"),
  ]);
}

test("AC-MD-003.01 AC-MD-003.02 AC-MD-003.03 AC-MD-003.04 wires persistent course management", async ({
  page,
}) => {
  test.setTimeout(120_000);

  const administratorId = await signInAsQaAdmin(page);
  const environment = databaseEnvironmentSchema.parse(process.env);
  const database = postgres(environment.DATABASE_URL, { max: 1 });
  let fixture: CourseFixture | null = null;

  try {
    const courseFixture = await createCourseFixture(database, administratorId);
    fixture = courseFixture;
    const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
    const courseCode = `FE-${suffix}`;
    const initialName = `Kedokteran Digital ${suffix}`;
    const updatedName = `Riset Kedokteran Digital ${suffix}`;

    await page.goto("/master-data/mata-kuliah");
    await page.getByRole("button", { name: "Tambah mata kuliah" }).click();
    await page.getByLabel("Kode mata kuliah").fill(courseCode);
    await page.locator("#course-name").fill(initialName);
    await page.locator("#course-program").selectOption(courseFixture.programId);
    await page.getByRole("button", { name: "Simpan mata kuliah" }).click();

    const createdRow = page.getByRole("row", {
      name: new RegExp(`${courseCode}.*${initialName}.*${courseFixture.programCode}`),
    });

    await expect(createdRow).toBeVisible();
    await page.reload();
    await submitCourseSearch(page, courseCode);
    await expect(createdRow).toBeVisible();

    await page.getByRole("button", { name: "Tambah mata kuliah" }).click();
    await page.getByLabel("Kode mata kuliah").fill(courseCode);
    await page.locator("#course-name").fill("Kode duplikat");
    await page.locator("#course-program").selectOption(courseFixture.programId);
    await page.getByRole("button", { name: "Simpan mata kuliah" }).click();
    await expect(
      page.getByText("Kode mata kuliah sudah digunakan.", { exact: true }),
    ).toBeVisible();
    await expect(createdRow).toHaveCount(1);
    await page.getByRole("button", { name: "Batal" }).click();

    await createdRow.getByRole("button", { name: `Ubah ${courseCode}` }).click();
    await page.locator("#course-name").fill(updatedName);
    await page.getByRole("button", { name: "Simpan mata kuliah" }).click();

    const updatedRow = page.getByRole("row", {
      name: new RegExp(`${courseCode}.*${updatedName}.*${courseFixture.programCode}`),
    });

    await expect(updatedRow).toBeVisible();
    await updatedRow.getByRole("button", { name: `Lihat ${courseCode}` }).click();
    await expect(page.getByRole("dialog", { name: "Rincian mata kuliah" })).toContainText(
      updatedName,
    );
    await page.getByRole("button", { name: "Tutup", exact: true }).click();

    const courseRows = await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;

      return transaction`SELECT id FROM academic.mata_kuliah WHERE kode = ${courseCode}`;
    });

    const courseId = z.string().uuid().parse(courseRows[0]?.id);

    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`
        INSERT INTO academic.kelas (
          id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
        ) VALUES (
          ${courseFixture.classId}, ${courseId}, ${courseFixture.semesterId}, ${courseFixture.programId},
          ${courseFixture.startYear}, ${`Kelas Uji ${suffix}`}
        )
      `;
    });

    await updatedRow.getByRole("button", { name: `Hapus ${courseCode}` }).click();
    await page.getByRole("button", { name: "Konfirmasi hapus" }).click();
    await expect(
      page.getByText("Mata kuliah masih digunakan oleh kelas.", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Perbaiki kelas terkait terlebih dahulu sebelum menghapus mata kuliah."),
    ).toBeVisible();
    await expect(updatedRow).toBeVisible();

    const retainedRows = await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;

      return transaction`
        SELECT
          (SELECT count(*)::int FROM academic.kelas WHERE id = ${courseFixture.classId}) AS class_count,
          (SELECT count(*)::int FROM academic.mata_kuliah WHERE id = ${courseId}) AS course_count
      `;
    });

    expect(retainedRows[0]).toMatchObject({ class_count: 1, course_count: 1 });
  } finally {
    try {
      if (fixture) await cleanupCourseFixture(database, administratorId, fixture);
    } finally {
      await database.end({ timeout: 5 });
    }
  }
});

test("review F1 and F2 searches courses and loads study programs past page one", async ({
  page,
}) => {
  test.setTimeout(120_000);

  const administratorId = await signInAsQaAdmin(page);
  const environment = databaseEnvironmentSchema.parse(process.env);
  const database = postgres(environment.DATABASE_URL, { max: 1 });
  let fixture: CoursePagingFixture | null = null;

  try {
    fixture = await createCoursePagingFixture(database, administratorId);
    await page.goto("/master-data/mata-kuliah");

    await expect(page.getByRole("row", { name: new RegExp(fixture.searchCode) })).toHaveCount(0);
    await submitCourseSearch(page, fixture.searchCode);

    const searchResult = page.getByRole("row", {
      name: new RegExp(`${fixture.searchCode}.*${fixture.searchName}`),
    });

    await expect(searchResult).toBeVisible();
    await expect(page.getByText("1 mata kuliah ditemukan", { exact: true })).toBeVisible();

    await submitCourseSearch(page, "");
    await page.getByRole("button", { name: "Tambah mata kuliah" }).click();
    await page.getByLabel("Kode mata kuliah").fill(fixture.savedCourseCode);
    await page.locator("#course-name").fill(fixture.savedCourseName);
    await page.locator("#course-program").selectOption(fixture.selectedProgramId);
    await page.getByRole("button", { name: "Simpan mata kuliah" }).click();
    await page.reload();

    await submitCourseSearch(page, fixture.savedCourseCode);

    await expect(
      page.getByRole("row", {
        name: new RegExp(
          `${fixture.savedCourseCode}.*${fixture.savedCourseName}.*${fixture.selectedProgramCode}`,
        ),
      }),
    ).toBeVisible();
  } finally {
    try {
      if (fixture) await cleanupCoursePagingFixture(database, administratorId, fixture);
    } finally {
      await database.end({ timeout: 5 });
    }
  }
});
