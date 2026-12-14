import { randomUUID } from "node:crypto";
import postgres, { type TransactionSql } from "postgres";
import { z } from "zod";

export type ProgramRecord = {
  code: string;
  defaultCapacity: number;
  id: string;
  level: "PPDGS" | "S2" | "S3";
  name: string;
};

export type ReferencedProgramFixture = {
  classId: string;
  code: string;
  courseId: string;
  id: string;
  semesterId: string;
};

export type ReferencedProgramCounts = {
  classes: number;
  courses: number;
  programs: number;
};

const programRecordSchema = z.object({
  code: z.string(),
  defaultCapacity: z.number().int(),
  id: z.uuid(),
  level: z.enum(["PPDGS", "S2", "S3"]),
  name: z.string(),
});

const referencedProgramCountsSchema = z.object({
  classes: z.number().int(),
  courses: z.number().int(),
  programs: z.number().int(),
});

async function withRlsContext<T>(
  databaseUrl: string,
  authUserId: string,
  operation: (transaction: TransactionSql) => Promise<T>,
): Promise<T> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    return await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${authUserId}, true)`;

      return operation(transaction);
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

export function uniqueProgramCode(): string {
  return `PW-${randomUUID().replaceAll("-", "").slice(0, 12)}`;
}

export async function readProgramByCode(
  databaseUrl: string,
  authUserId: string,
  code: string,
): Promise<ProgramRecord | null> {
  return withRlsContext(databaseUrl, authUserId, async (transaction) => {
    const [program] = await transaction`
      SELECT id::text, kode AS code, nama AS name, jenjang AS level,
             kapasitas_default AS "defaultCapacity"
      FROM academic.program_studi
      WHERE kode = ${code}
    `;

    return program ? programRecordSchema.parse(program) : null;
  });
}

export async function removeProgramByCode(
  databaseUrl: string,
  authUserId: string,
  code: string,
): Promise<void> {
  await withRlsContext(databaseUrl, authUserId, async (transaction) => {
    await transaction`DELETE FROM academic.program_studi WHERE kode = ${code}`;
  });
}

export async function createProgramBatch(
  databaseUrl: string,
  authUserId: string,
  count: number,
): Promise<{ codes: string[]; prefix: string }> {
  const prefix = `PW-BATCH-${randomUUID().replaceAll("-", "").slice(0, 8)}-`;

  const codes = Array.from(
    { length: count },
    (_, index) => `${prefix}${String(index).padStart(3, "0")}`,
  );

  await withRlsContext(databaseUrl, authUserId, async (transaction) => {
    for (const code of codes) {
      await transaction`
        INSERT INTO academic.program_studi (kode, nama, jenjang, kapasitas_default)
        VALUES (${code}, ${`Program Batch ${code.slice(-3)}`}, 'S2', 24)
      `;
    }
  });

  return { codes, prefix };
}

export async function removeProgramsByPrefix(
  databaseUrl: string,
  authUserId: string,
  prefix: string,
): Promise<void> {
  await withRlsContext(databaseUrl, authUserId, async (transaction) => {
    await transaction`DELETE FROM academic.program_studi WHERE kode LIKE ${`${prefix}%`}`;
  });
}

export async function createReferencedProgram(
  databaseUrl: string,
  authUserId: string,
): Promise<ReferencedProgramFixture> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12);

  const fixture = {
    classId: randomUUID(),
    code: `PW-${suffix}`,
    courseId: randomUUID(),
    id: randomUUID(),
    semesterId: randomUUID(),
  };

  const startYear = 2000 + (Number.parseInt(suffix.slice(0, 4), 16) % 7000);

  await withRlsContext(databaseUrl, authUserId, async (transaction) => {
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
  databaseUrl: string,
  authUserId: string,
  fixture: ReferencedProgramFixture,
): Promise<void> {
  await withRlsContext(databaseUrl, authUserId, async (transaction) => {
    await transaction`DELETE FROM academic.kelas WHERE id = ${fixture.classId}`;
    await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
    await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;
    await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.id}`;
  });
}

export async function referencedProgramCounts(
  databaseUrl: string,
  authUserId: string,
  fixture: ReferencedProgramFixture,
): Promise<ReferencedProgramCounts> {
  return withRlsContext(databaseUrl, authUserId, async (transaction) => {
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
