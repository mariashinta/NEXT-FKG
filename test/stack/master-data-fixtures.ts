import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { sql } from "drizzle-orm";
import { expect } from "vitest";
import { z } from "zod";
import { type DatabaseTransaction } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";

const integrationEnvironment = z
  .object({
    SUPABASE_URL: z.string().url(),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    QA_SEED_ADMIN_EMAIL: z.email(),
    QA_SEED_ADMIN_PASSWORD: z.string().min(12),
  })
  .parse(process.env);

export type FixtureIds = {
  programStudiId: string;
  programStudiCode: string;
  tahunAjaranId: string;
  tahunMulai: number;
  mataKuliahId: string;
  mataKuliahCode: string;
  mahasiswaId: string;
  nim: string;
  dosenId: string;
  nip: string;
  kelasId: string;
  additionalDosenIds: string[];
};

export type DomainCounts = {
  program_studi: number;
  tahun_ajaran: number;
  mata_kuliah: number;
  mahasiswa: number;
  dosen: number;
  kelas: number;
  kelas_mahasiswa: number;
  kelas_dosen: number;
};

export const domainCountsQuery = sql`
  SELECT
    (SELECT count(*)::int FROM academic.program_studi) AS program_studi,
    (SELECT count(*)::int FROM academic.tahun_ajaran) AS tahun_ajaran,
    (SELECT count(*)::int FROM academic.mata_kuliah) AS mata_kuliah,
    (SELECT count(*)::int FROM academic.mahasiswa) AS mahasiswa,
    (SELECT count(*)::int FROM academic.dosen) AS dosen,
    (SELECT count(*)::int FROM academic.kelas) AS kelas,
    (SELECT count(*)::int FROM academic.kelas_mahasiswa) AS kelas_mahasiswa,
    (SELECT count(*)::int FROM academic.kelas_dosen) AS kelas_dosen
`;

export async function createQaAdministratorId(): Promise<string> {
  const supabase = createClient(
    integrationEnvironment.SUPABASE_URL,
    integrationEnvironment.SUPABASE_PUBLISHABLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const signIn = await supabase.auth.signInWithPassword({
    email: integrationEnvironment.QA_SEED_ADMIN_EMAIL,
    password: integrationEnvironment.QA_SEED_ADMIN_PASSWORD,
  });

  expect(signIn.error).toBeNull();
  expect(signIn.data.session).not.toBeNull();

  if (!signIn.data.session) throw new Error("QA seed did not produce an Auth session");

  const verification = await supabase.auth.getUser(signIn.data.session.access_token);

  expect(verification.error).toBeNull();
  expect(verification.data.user).not.toBeNull();

  if (!verification.data.user) throw new Error("Supabase Auth did not verify the QA user");

  return verification.data.user.id;
}

export async function withMasterDataFixture<Result>(
  administratorId: string,
  operation: (transaction: DatabaseTransaction, ids: FixtureIds) => Promise<Result>,
): Promise<Result> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
  const yearStart = 1900 + (Number.parseInt(suffix.slice(0, 4), 16) % 8000);

  const ids: FixtureIds = {
    programStudiId: randomUUID(),
    programStudiCode: `PG-${suffix}`,
    tahunAjaranId: randomUUID(),
    tahunMulai: yearStart,
    mataKuliahId: randomUUID(),
    mataKuliahCode: `MK-${suffix}`,
    mahasiswaId: randomUUID(),
    nim: `M${suffix}`,
    dosenId: randomUUID(),
    nip: `D${suffix}`,
    kelasId: randomUUID(),
    additionalDosenIds: [],
  };

  return withIdentityRlsContext(administratorId, async (transaction) => {
    try {
      await transaction.execute(sql`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (${ids.programStudiId}, ${ids.programStudiCode}, 'Prodi Uji', 'S2', 30)
      `);
      await transaction.execute(sql`
        INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
        VALUES (${ids.tahunAjaranId}, ${ids.tahunMulai}, ${ids.tahunMulai + 1}, 'Ganjil')
      `);
      await transaction.execute(sql`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES (${ids.mataKuliahId}, ${ids.mataKuliahCode}, 'Mata Kuliah Uji', ${ids.programStudiId})
      `);
      await transaction.execute(sql`
        INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id)
        VALUES (${ids.mahasiswaId}, ${ids.nim}, 'Mahasiswa Uji', ${yearStart}, ${ids.programStudiId})
      `);
      await transaction.execute(sql`
        INSERT INTO academic.dosen (id, nip, nama, departemen)
        VALUES (${ids.dosenId}, ${ids.nip}, 'Dosen Uji', 'Departemen Uji')
      `);
      await transaction.execute(sql`
        INSERT INTO academic.kelas (
          id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
        ) VALUES (
          ${ids.kelasId}, ${ids.mataKuliahId}, ${ids.tahunAjaranId}, ${ids.programStudiId},
          ${yearStart}, ${`Kelas Uji ${suffix}`}
        )
      `);
      await transaction.execute(sql`
        INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id)
        VALUES (${ids.kelasId}, ${ids.mahasiswaId})
      `);
      await transaction.execute(sql`
        INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
        VALUES (${ids.kelasId}, ${ids.dosenId}, 'pjmk')
      `);

      return await operation(transaction, ids);
    } finally {
      await transaction.execute(
        sql`DELETE FROM academic.kelas_dosen WHERE kelas_id = ${ids.kelasId}`,
      );
      await transaction.execute(
        sql`DELETE FROM academic.kelas_mahasiswa WHERE kelas_id = ${ids.kelasId}`,
      );
      await transaction.execute(sql`DELETE FROM academic.kelas WHERE id = ${ids.kelasId}`);

      for (const lecturerId of ids.additionalDosenIds) {
        await transaction.execute(sql`DELETE FROM academic.dosen WHERE id = ${lecturerId}`);
      }

      await transaction.execute(sql`DELETE FROM academic.dosen WHERE id = ${ids.dosenId}`);
      await transaction.execute(sql`DELETE FROM academic.mahasiswa WHERE id = ${ids.mahasiswaId}`);
      await transaction.execute(
        sql`DELETE FROM academic.mata_kuliah WHERE id = ${ids.mataKuliahId}`,
      );
      await transaction.execute(
        sql`DELETE FROM academic.tahun_ajaran WHERE id = ${ids.tahunAjaranId}`,
      );
      await transaction.execute(
        sql`DELETE FROM academic.program_studi WHERE id = ${ids.programStudiId}`,
      );
    }
  });
}

export async function expectPostgresError(
  transaction: DatabaseTransaction,
  code: string,
  operation: (savepoint: DatabaseTransaction) => Promise<void>,
): Promise<void> {
  let failure: unknown;

  try {
    await transaction.transaction(operation);
  } catch (error) {
    failure = error;
  }

  expect(failure).toMatchObject({ cause: { code } });
}

export async function expectFixtureRetained(
  transaction: DatabaseTransaction,
  ids: FixtureIds,
): Promise<void> {
  const [counts] = await transaction.execute<DomainCounts>(sql`
    SELECT
      (SELECT count(*)::int FROM academic.program_studi WHERE id = ${ids.programStudiId}) AS program_studi,
      (SELECT count(*)::int FROM academic.tahun_ajaran WHERE id = ${ids.tahunAjaranId}) AS tahun_ajaran,
      (SELECT count(*)::int FROM academic.mata_kuliah WHERE id = ${ids.mataKuliahId}) AS mata_kuliah,
      (SELECT count(*)::int FROM academic.mahasiswa WHERE id = ${ids.mahasiswaId}) AS mahasiswa,
      (SELECT count(*)::int FROM academic.dosen WHERE id = ${ids.dosenId}) AS dosen,
      (SELECT count(*)::int FROM academic.kelas WHERE id = ${ids.kelasId}) AS kelas,
      (SELECT count(*)::int FROM academic.kelas_mahasiswa WHERE kelas_id = ${ids.kelasId}) AS kelas_mahasiswa,
      (SELECT count(*)::int FROM academic.kelas_dosen WHERE kelas_id = ${ids.kelasId}) AS kelas_dosen
  `);

  expect(counts).toEqual({
    program_studi: 1,
    tahun_ajaran: 1,
    mata_kuliah: 1,
    mahasiswa: 1,
    dosen: 1,
    kelas: 1,
    kelas_mahasiswa: 1,
    kelas_dosen: 1,
  });
}
