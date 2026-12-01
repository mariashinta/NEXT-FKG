import { randomUUID } from "node:crypto";
import { createClient, type Session } from "@supabase/supabase-js";
import { expect as playwrightExpect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { z } from "zod";
import { createStudent, searchFor } from "./student-management-helpers";

const studentTestEnvironment = z.object({
  APP_ORIGIN: z.string().url(),
  DATABASE_URL: z.string().url(),
  QA_SEED_ADMIN_EMAIL: z.email(),
  QA_SEED_ADMIN_PASSWORD: z.string().min(12),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_URL: z.string().url(),
});

const expect = playwrightExpect.configure({ timeout: 15_000 });

type StudentFixture = {
  classId: string;
  courseId: string;
  firstNim: string;
  programCode: string;
  programCodePrefix: string;
  programId: string;
  paginationNimPrefix: string;
  secondNim: string;
  semesterId: string;
};

function sessionCookie(session: Session, origin: string) {
  return {
    name: "next-fkg-auth-token",
    value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
    url: origin,
    httpOnly: true,
    sameSite: "Lax" as const,
    secure: false,
  };
}

async function signInAsQaAdmin(page: Page): Promise<string> {
  const environment = studentTestEnvironment.parse(process.env);

  const supabase = createClient(environment.SUPABASE_URL, environment.SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const signIn = await supabase.auth.signInWithPassword({
    email: environment.QA_SEED_ADMIN_EMAIL,
    password: environment.QA_SEED_ADMIN_PASSWORD,
  });

  expect(signIn.error).toBeNull();

  if (!signIn.data.session) throw new Error("QA Administrator sign-in did not return a session.");

  await page.context().addCookies([sessionCookie(signIn.data.session, environment.APP_ORIGIN)]);

  return signIn.data.session.user.id;
}

function createFixture(): StudentFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const programCodePrefix = `ZZZE2E-${suffix}`;
  const paginationNimPrefix = `E2EP${suffix}`;

  return {
    classId: randomUUID(),
    courseId: randomUUID(),
    firstNim: `${paginationNimPrefix}00`,
    programCode: `${programCodePrefix}-100`,
    programCodePrefix,
    programId: randomUUID(),
    paginationNimPrefix,
    secondNim: `${paginationNimPrefix}26`,
    semesterId: randomUUID(),
  };
}

async function createProgram(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  fixture: StudentFixture,
): Promise<void> {
  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      SELECT
        CASE WHEN number = 100 THEN ${fixture.programId} ELSE gen_random_uuid() END,
        ${fixture.programCodePrefix} || '-' || lpad(number::text, 3, '0'),
        'Program Uji Mahasiswa ' || number::text,
        'S2',
        20
      FROM generate_series(0, 100) AS numbers(number)
    `;
    await transaction`
      INSERT INTO academic.mahasiswa (nim, nama, angkatan, program_studi_id)
      SELECT
        ${fixture.paginationNimPrefix} || lpad(number::text, 2, '0'),
        'Mahasiswa Paginasi ' || number::text,
        ${new Date().getFullYear()},
        ${fixture.programId}
      FROM generate_series(1, 25) AS numbers(number)
    `;
  });
}

async function createClassHistory(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  fixture: StudentFixture,
  studentId: string,
): Promise<void> {
  const yearStart = 5000 + (Number.parseInt(fixture.classId.slice(0, 4), 16) % 4000);

  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`
      INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
      VALUES (${fixture.semesterId}, ${yearStart}, ${yearStart + 1}, 'Ganjil')
    `;
    await transaction`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES (${fixture.courseId}, ${`E2E-${fixture.programCode}`}, 'Mata Kuliah Uji', ${fixture.programId})
    `;
    await transaction`
      INSERT INTO academic.kelas (
        id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
      ) VALUES (
        ${fixture.classId}, ${fixture.courseId}, ${fixture.semesterId}, ${fixture.programId},
        ${new Date().getFullYear()}, ${`Kelas Uji ${fixture.programCode}`}
      )
    `;
    await transaction`
      INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id)
      VALUES (${fixture.classId}, ${studentId})
    `;
  });
}

async function cleanupFixture(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  fixture: StudentFixture,
): Promise<void> {
  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`DELETE FROM academic.kelas_mahasiswa WHERE kelas_id = ${fixture.classId}`;
    await transaction`DELETE FROM academic.kelas WHERE id = ${fixture.classId}`;
    await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
    await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;
    await transaction`DELETE FROM academic.mahasiswa WHERE program_studi_id = ${fixture.programId}`;
    await transaction`
      DELETE FROM academic.program_studi WHERE kode LIKE ${`${fixture.programCodePrefix}-%`}
    `;
  });
}

test("AC-MD-004.01 persists and searches a student; AC-MD-004.02 rejects duplicate NIM; AC-MD-004.03 edits and deletes an unused student; AC-MD-004.04 preserves class history", async ({
  page,
}) => {
  test.setTimeout(120_000);

  const administratorId = await signInAsQaAdmin(page);
  const environment = studentTestEnvironment.parse(process.env);
  const database = postgres(environment.DATABASE_URL, { max: 1 });
  const fixture = createFixture();

  try {
    await createProgram(database, administratorId, fixture);
    await page.goto("/master-data/mahasiswa");
    await expect(page.getByRole("heading", { name: "Mahasiswa", exact: true })).toBeVisible();

    await createStudent(page, fixture.firstNim, "Mahasiswa Satu", fixture.programId);
    await searchFor(page, fixture.firstNim);
    const firstStudentRow = page.getByRole("row", { name: new RegExp(fixture.firstNim) });
    await expect(firstStudentRow).toContainText(fixture.programCode);
    await expect(firstStudentRow).toContainText("Program Uji Mahasiswa 100");

    await page.goto(`/master-data/mahasiswa?search=${fixture.paginationNimPrefix}&page=2`);
    await expect(page.getByText("26 mahasiswa ditemukan")).toBeVisible();
    await createStudent(
      page,
      `${fixture.paginationNimPrefix}99`,
      "Mahasiswa Paginasi Baru",
      fixture.programId,
    );
    await expect(page.getByText("27 mahasiswa ditemukan")).toBeVisible();
    await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(2);
    await page.reload();
    await expect(page.getByText("27 mahasiswa ditemukan")).toBeVisible();
    await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(2);

    const lastStudentOnPageTwo = `${fixture.paginationNimPrefix}99`;
    await page.getByRole("button", { name: `Hapus ${lastStudentOnPageTwo}` }).click();
    await page.getByRole("button", { name: "Konfirmasi hapus" }).click();
    await expect(page.getByText("26 mahasiswa ditemukan")).toBeVisible();
    await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1);

    const onlyStudentOnPageTwo = `${fixture.paginationNimPrefix}25`;
    await page.getByRole("button", { name: `Hapus ${onlyStudentOnPageTwo}` }).click();
    await page.getByRole("button", { name: "Konfirmasi hapus" }).click();
    await expect(page).toHaveURL(new RegExp(`[?&]search=${fixture.paginationNimPrefix}(?:&|$)`));
    await expect(page).not.toHaveURL(/[?&]page=2(?:&|$)/);
    await expect(page.getByRole("searchbox", { name: "Cari NIM atau nama mahasiswa" })).toHaveValue(
      fixture.paginationNimPrefix,
    );
    await expect(page.getByText("25 mahasiswa ditemukan")).toBeVisible();
    await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(25);

    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`
        DELETE FROM academic.mahasiswa
        WHERE program_studi_id = ${fixture.programId}
          AND nim LIKE ${`${fixture.paginationNimPrefix}%`}
          AND nim <> ${fixture.firstNim}
      `;
      await transaction`
        DELETE FROM academic.program_studi
        WHERE kode LIKE ${`${fixture.programCodePrefix}-%`}
          AND id <> ${fixture.programId}
      `;
    });

    await searchFor(page, fixture.firstNim);
    await page.reload({ waitUntil: "load" });
    await expect(page.getByRole("row", { name: new RegExp(fixture.firstNim) })).toBeVisible();

    await page.getByRole("button", { name: "Tambah mahasiswa" }).click();
    await page.getByLabel("NIM", { exact: true }).fill(fixture.firstNim);
    await page.getByLabel("Nama mahasiswa", { exact: true }).fill("NIM Duplikat");
    await page.getByLabel("Angkatan", { exact: true }).fill(String(new Date().getFullYear()));
    await page.getByLabel("Program Studi", { exact: true }).selectOption(fixture.programId);
    await page.getByRole("button", { name: "Simpan mahasiswa" }).click();
    await expect(page.getByText("NIM harus unik. Gunakan NIM yang belum terdaftar.")).toBeVisible();
    await page.getByRole("button", { name: "Batal" }).click();

    await createStudent(page, fixture.secondNim, "Mahasiswa Riwayat", fixture.programId);
    await searchFor(page, fixture.secondNim);
    await page.getByRole("button", { name: `Ubah ${fixture.secondNim}` }).click();
    await expect(page.getByRole("dialog", { name: "Ubah mahasiswa" })).toBeVisible();
    await page.getByLabel("NIM", { exact: true }).fill(fixture.firstNim);
    await page.getByRole("button", { name: "Simpan mahasiswa" }).click();
    await expect(page.getByText("NIM harus unik. Gunakan NIM yang belum terdaftar.")).toBeVisible();
    await page.getByRole("button", { name: "Batal" }).click();

    await searchFor(page, fixture.firstNim);
    await page.getByRole("button", { name: `Ubah ${fixture.firstNim}` }).click();
    await expect(page.getByRole("dialog", { name: "Ubah mahasiswa" })).toBeVisible();
    await page.getByLabel("Nama mahasiswa", { exact: true }).fill("Mahasiswa Satu Diperbarui");
    await page.getByLabel("Status", { exact: true }).selectOption("cuti");
    await page.getByRole("button", { name: "Simpan mahasiswa" }).click();
    await expect(
      page.getByRole("row", {
        name: new RegExp(`${fixture.firstNim}.*Mahasiswa Satu Diperbarui.*Cuti`),
      }),
    ).toBeVisible();

    await page.getByRole("button", { name: `Hapus ${fixture.firstNim}` }).click();
    await page.getByRole("button", { name: "Konfirmasi hapus" }).click();
    await expect(page.getByRole("row", { name: new RegExp(fixture.firstNim) })).toHaveCount(0);

    const secondStudentId = await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;

      const rows = await transaction`
        SELECT id::text AS id FROM academic.mahasiswa WHERE nim = ${fixture.secondNim}
      `;

      const student = z
        .array(z.object({ id: z.uuid() }))
        .parse(rows)
        .at(0);

      if (!student) throw new Error("Mahasiswa fixture was not saved.");

      return student.id;
    });

    await createClassHistory(database, administratorId, fixture, secondStudentId);
    await searchFor(page, fixture.secondNim);
    await page.getByRole("button", { name: `Hapus ${fixture.secondNim}` }).click();
    await page.getByRole("button", { name: "Konfirmasi hapus" }).click();
    await expect(
      page.getByText("Mahasiswa masih tercatat pada riwayat kelas dan tidak dapat dihapus."),
    ).toBeVisible();
    await expect(
      page.getByText("Riwayat kelas tetap utuh. Hapus keikutsertaan kelas terlebih dahulu."),
    ).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(fixture.secondNim) })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("row", { name: new RegExp(fixture.secondNim) })).toBeVisible();

    const membership = await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;

      return transaction`
        SELECT 1 FROM academic.kelas_mahasiswa
        WHERE kelas_id = ${fixture.classId} AND mahasiswa_id = ${secondStudentId}
      `;
    });

    expect(membership).toHaveLength(1);
  } finally {
    try {
      await cleanupFixture(database, administratorId, fixture);
    } finally {
      await database.end({ timeout: 5 });
    }
  }
});
