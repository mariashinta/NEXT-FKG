import { randomUUID } from "node:crypto";
import { createClient, type Session } from "@supabase/supabase-js";
import postgres, { type TransactionSql } from "postgres";
import { z } from "zod";

const environmentSchema = z.object({
  APP_ORIGIN: z.string().url(),
  DATABASE_URL: z.string().url(),
  SUPABASE_URL: z.string().url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  QA_SEED_ADMIN_EMAIL: z.email(),
  QA_SEED_ADMIN_PASSWORD: z.string().min(12),
});

export type ReferencedProgramFixture = {
  classId: string;
  courseId: string;
  id: string;
  semesterId: string;
  code: string;
};

export type ProgramListPageFixture = {
  codes: string[];
  expectedPage: number;
  prefix: string;
  targetCode: string;
};

const programRecordSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  level: z.string(),
  defaultCapacity: z.number().int(),
});

const referencedProgramCountsSchema = z.object({
  programs: z.number().int(),
  courses: z.number().int(),
  classes: z.number().int(),
});

type ProgramRecord = z.infer<typeof programRecordSchema>;

type ReferencedProgramCounts = z.infer<typeof referencedProgramCountsSchema>;

function environment() {
  return environmentSchema.parse(process.env);
}

function sessionCookie(session: Session) {
  return {
    name: "next-fkg-auth-token",
    value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
    url: environment().APP_ORIGIN,
    httpOnly: true,
    sameSite: "Lax" as const,
    secure: false,
  };
}

export async function signInAsQaAdmin(page: import("@playwright/test").Page): Promise<string> {
  const config = environment();

  const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const result = await supabase.auth.signInWithPassword({
    email: config.QA_SEED_ADMIN_EMAIL,
    password: config.QA_SEED_ADMIN_PASSWORD,
  });

  if (!result.data.session) throw new Error("QA Administrator sign-in did not return a session.");

  await page.context().addCookies([sessionCookie(result.data.session)]);

  return result.data.session.user.id;
}

async function withRlsContext<T>(
  authUserId: string,
  operation: (transaction: TransactionSql) => Promise<T>,
): Promise<T> {
  const database = postgres(environment().DATABASE_URL, { max: 1 });

  try {
    return await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${authUserId}, true)`;

      return operation(transaction);
    });
  } finally {
    await database.end();
  }
}

export function uniqueProgramCode(): string {
  return `PW-${randomUUID().replaceAll("-", "").slice(0, 12)}`;
}

export async function removeProgramByCode(authUserId: string, code: string): Promise<void> {
  await withRlsContext(authUserId, async (transaction) => {
    await transaction`DELETE FROM academic.program_studi WHERE kode = ${code}`;
  });
}

export async function createProgramListPageFixture(
  authUserId: string,
): Promise<ProgramListPageFixture> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 8);
  const prefix = `000-${suffix}-`;

  const codes = Array.from(
    { length: 200 },
    (_, index) => `${prefix}${String(index).padStart(3, "0")}`,
  );

  const targetCode = `${prefix}200`;
  let programsAhead = 0;

  await withRlsContext(authUserId, async (transaction) => {
    const [count] = await transaction`
      SELECT count(*)::int AS total
      FROM academic.program_studi
      WHERE kode < ${targetCode}
    `;

    if (!count) throw new Error("The program list rank fixture could not count preceding rows.");

    programsAhead = Number(count.total);

    await transaction`
      INSERT INTO academic.program_studi (kode, nama, jenjang, kapasitas_default)
      SELECT ${prefix} || lpad(series.n::text, 3, '0'),
             'Program Halaman Uji ' || series.n::text, 'S2', 24
      FROM generate_series(0, 199) AS series(n)
    `;
  });

  return {
    codes,
    expectedPage: Math.ceil((programsAhead + codes.length + 1) / 25),
    prefix,
    targetCode,
  };
}

export async function removeProgramListPageFixture(
  authUserId: string,
  fixture: ProgramListPageFixture,
): Promise<void> {
  await withRlsContext(authUserId, async (transaction) => {
    await transaction`DELETE FROM academic.program_studi WHERE kode LIKE ${`${fixture.prefix}%`}`;
  });
}

export async function readProgramByCode(
  authUserId: string,
  code: string,
): Promise<ProgramRecord | null> {
  return withRlsContext(authUserId, async (transaction) => {
    const [program] = await transaction`
      SELECT id::text, kode AS code, nama AS name, jenjang AS level,
             kapasitas_default AS "defaultCapacity"
      FROM academic.program_studi
      WHERE kode = ${code}
    `;

    return program ? programRecordSchema.parse(program) : null;
  });
}

export async function createReferencedProgram(
  authUserId: string,
): Promise<ReferencedProgramFixture> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12);

  const fixture = {
    id: randomUUID(),
    courseId: randomUUID(),
    semesterId: randomUUID(),
    classId: randomUUID(),
    code: `PW-${suffix}`,
  };

  const startYear = 2000 + (Number.parseInt(suffix.slice(0, 4), 16) % 7000);

  await withRlsContext(authUserId, async (transaction) => {
    await transaction`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES (${fixture.id}, ${fixture.code}, 'Program Referensi Uji', 'S2', 30)
    `;
    await transaction`
      INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
      VALUES (${fixture.semesterId}, ${startYear}, ${startYear + 1}, 'Ganjil')
    `;
    await transaction`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES (${fixture.courseId}, ${`MK-${suffix}`}, 'Mata Kuliah Referensi Uji', ${fixture.id})
    `;
    await transaction`
      INSERT INTO academic.kelas (
        id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
      ) VALUES (
        ${fixture.classId}, ${fixture.courseId}, ${fixture.semesterId}, ${fixture.id},
        ${startYear}, ${`Kelas Referensi Uji ${suffix}`}
      )
    `;
  });

  return fixture;
}

export async function removeReferencedProgram(
  authUserId: string,
  fixture: ReferencedProgramFixture,
): Promise<void> {
  await withRlsContext(authUserId, async (transaction) => {
    await transaction`DELETE FROM academic.kelas WHERE id = ${fixture.classId}`;
    await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
    await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;
    await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.id}`;
  });
}

export async function referencedProgramCounts(
  authUserId: string,
  fixture: ReferencedProgramFixture,
): Promise<ReferencedProgramCounts> {
  return withRlsContext(authUserId, async (transaction) => {
    const [counts] = await transaction`
      SELECT
        (SELECT count(*)::int FROM academic.program_studi WHERE id = ${fixture.id}) AS programs,
        (SELECT count(*)::int FROM academic.mata_kuliah WHERE id = ${fixture.courseId}) AS courses,
        (SELECT count(*)::int FROM academic.kelas WHERE id = ${fixture.classId}) AS classes
    `;

    if (!counts) throw new Error("The referenced Program Studi fixture was not visible.");

    return referencedProgramCountsSchema.parse(counts);
  });
}
