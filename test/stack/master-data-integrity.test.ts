import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDatabase } from "@/server/db/database";
import {
  createQaAdministratorId,
  domainCountsQuery,
  expectFixtureRetained,
  expectPostgresError,
  type DomainCounts,
  withMasterDataFixture,
} from "./master-data-fixtures";

let administratorId: string;

describe("master data database integrity", () => {
  beforeAll(async () => {
    administratorId = await createQaAdministratorId();
  });

  afterAll(async () => closeDatabase());

  it("enforces unique master identifiers, class membership, and the single PJMK rule", async () => {
    expect.assertions(8);

    await withMasterDataFixture(administratorId, async (transaction, ids) => {
      await expectPostgresError(transaction, "23505", async (savepoint) => {
        await savepoint.execute(sql`
          INSERT INTO academic.program_studi (kode, nama, jenjang, kapasitas_default)
          VALUES (${ids.programStudiCode}, 'Prodi Duplikat', 'S2', 30)
        `);
      });
      await expectPostgresError(transaction, "23505", async (savepoint) => {
        await savepoint.execute(sql`
          INSERT INTO academic.tahun_ajaran (tahun_mulai, tahun_selesai, semester)
          VALUES (${ids.tahunMulai}, ${ids.tahunMulai + 1}, 'Ganjil')
        `);
      });
      await expectPostgresError(transaction, "23505", async (savepoint) => {
        await savepoint.execute(sql`
          INSERT INTO academic.mata_kuliah (kode, nama, program_studi_id)
          VALUES (${ids.mataKuliahCode}, 'Mata Kuliah Duplikat', ${ids.programStudiId})
        `);
      });
      await expectPostgresError(transaction, "23505", async (savepoint) => {
        await savepoint.execute(sql`
          INSERT INTO academic.mahasiswa (nim, nama, angkatan, program_studi_id)
          VALUES (${ids.nim}, 'Mahasiswa Duplikat', ${ids.tahunMulai}, ${ids.programStudiId})
        `);
      });
      await expectPostgresError(transaction, "23505", async (savepoint) => {
        await savepoint.execute(sql`
          INSERT INTO academic.dosen (nip, nama, departemen)
          VALUES (${ids.nip}, 'Dosen Duplikat', 'Departemen Uji')
        `);
      });
      await expectPostgresError(transaction, "23505", async (savepoint) => {
        await savepoint.execute(sql`
          INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id)
          VALUES (${ids.kelasId}, ${ids.mahasiswaId})
        `);
      });
      await transaction.execute(sql`
        INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
        VALUES (${ids.kelasId}, ${ids.dosenId}, 'pengampu')
      `);
      await expectPostgresError(transaction, "23505", async (savepoint) => {
        await savepoint.execute(sql`
          INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
          VALUES (${ids.kelasId}, ${ids.dosenId}, 'pengampu')
        `);
      });

      const secondLecturerId = randomUUID();
      ids.additionalDosenIds.push(secondLecturerId);

      await transaction.execute(sql`
        INSERT INTO academic.dosen (id, nip, nama, departemen)
        VALUES (${secondLecturerId}, ${`${ids.nip}X`}, 'Dosen Kedua', 'Departemen Uji')
      `);
      await expectPostgresError(transaction, "23505", async (savepoint) => {
        await savepoint.execute(sql`
          INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
          VALUES (${ids.kelasId}, ${secondLecturerId}, 'pjmk')
        `);
      });
    });
  });

  it("SEC-04 restricts master and class data to verified administrator context", async () => {
    expect.assertions(5);

    await withMasterDataFixture(administratorId, async (administrator, ids) => {
      const [runtimeRole] = await administrator.execute<{
        role: string;
        bypass_rls: boolean;
        owns_table: boolean;
      }>(sql`
        SELECT
          current_user AS role,
          runtime.rolbypassrls AS bypass_rls,
          pg_get_userbyid(relation.relowner) = current_user AS owns_table
        FROM pg_roles AS runtime
        CROSS JOIN pg_class AS relation
        JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
        WHERE runtime.rolname = current_user
          AND namespace.nspname = 'academic'
          AND relation.relname = 'program_studi'
      `);

      expect(runtimeRole).toEqual({ role: "app_runtime", bypass_rls: false, owns_table: false });

      try {
        await administrator.execute(sql`SELECT set_config('app.user_id', '', true)`);
        const [withoutContext] = await administrator.execute<DomainCounts>(domainCountsQuery);

        expect(withoutContext).toEqual({
          program_studi: 0,
          tahun_ajaran: 0,
          mata_kuliah: 0,
          mahasiswa: 0,
          dosen: 0,
          kelas: 0,
          kelas_mahasiswa: 0,
          kelas_dosen: 0,
        });

        await administrator.execute(sql`SELECT set_config('app.user_id', ${randomUUID()}, true)`);
        const [withoutAdministrator] = await administrator.execute<DomainCounts>(domainCountsQuery);

        expect(withoutAdministrator).toEqual({
          program_studi: 0,
          tahun_ajaran: 0,
          mata_kuliah: 0,
          mahasiswa: 0,
          dosen: 0,
          kelas: 0,
          kelas_mahasiswa: 0,
          kelas_dosen: 0,
        });
        await expectPostgresError(administrator, "42501", async (savepoint) => {
          await savepoint.execute(sql`
            INSERT INTO academic.program_studi (kode, nama, jenjang, kapasitas_default)
            VALUES ('RLS-DENIED', 'Tidak Diizinkan', 'S2', 30)
          `);
        });
      } finally {
        await administrator.execute(
          sql`SELECT set_config('app.user_id', ${administratorId}, true)`,
        );
      }

      await expectFixtureRetained(administrator, ids);
    });
  });
});
