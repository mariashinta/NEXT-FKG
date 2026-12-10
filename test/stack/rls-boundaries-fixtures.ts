import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { withIdentityRlsContext } from "@/server/db/identity-context";

export type PopulatedRlsFixtureIds = {
  programStudiId: string;
  tahunAjaranId: string;
  mataKuliahId: string;
  mahasiswaId: string;
  dosenId: string;
  kelasId: string;
  archiveDocId: string;
  archiveOpId: string;
};

/** Seed committed rows across all 12 domain/archive tables using the runtime Administrator RLS context. */
export async function seedPopulatedRlsFixture(
  administratorId: string,
): Promise<PopulatedRlsFixtureIds> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const startYear = 2100 + (Number.parseInt(suffix.slice(0, 3), 16) % 7000);

  const ids: PopulatedRlsFixtureIds = {
    programStudiId: randomUUID(),
    tahunAjaranId: randomUUID(),
    mataKuliahId: randomUUID(),
    mahasiswaId: randomUUID(),
    dosenId: randomUUID(),
    kelasId: randomUUID(),
    archiveDocId: randomUUID(),
    archiveOpId: randomUUID(),
  };

  const objectKey = `archive/${ids.kelasId}/${ids.archiveOpId}`;

  await withIdentityRlsContext(administratorId, async (tx) => {
    await tx.execute(sql`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES (${ids.programStudiId}, ${`RLS-${suffix}`}, 'Prodi RLS', 'S2', 25)
    `);
    await tx.execute(sql`
      INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
      VALUES (${ids.tahunAjaranId}, ${startYear}, ${startYear + 1}, 'Ganjil')
    `);
    await tx.execute(sql`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES (${ids.mataKuliahId}, ${`MKR-${suffix}`}, 'MK RLS', ${ids.programStudiId})
    `);
    await tx.execute(sql`
      INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id)
      VALUES (${ids.mahasiswaId}, ${`RM${suffix}`}, 'Mahasiswa RLS', ${startYear}, ${ids.programStudiId})
    `);
    await tx.execute(sql`
      INSERT INTO academic.dosen (id, nip, nama, departemen)
      VALUES (${ids.dosenId}, ${`RD${suffix}`}, 'Dosen RLS', 'Periodonsia')
    `);
    await tx.execute(sql`
      INSERT INTO academic.kelas (
        id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
      ) VALUES (
        ${ids.kelasId}, ${ids.mataKuliahId}, ${ids.tahunAjaranId}, ${ids.programStudiId},
        ${startYear}, ${`Kelas RLS ${suffix}`}
      )
    `);
    await tx.execute(sql`
      INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id)
      VALUES (${ids.kelasId}, ${ids.mahasiswaId})
    `);
    await tx.execute(sql`
      INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
      VALUES (${ids.kelasId}, ${ids.dosenId}, 'pjmk')
    `);
    await tx.execute(sql`
      INSERT INTO academic.nilai (
        kelas_id, mahasiswa_id, metode_input, nilai_angka, nilai_huruf, input_by, revision
      ) VALUES (
        ${ids.kelasId}, ${ids.mahasiswaId}, 'angka', 88, 'A', ${administratorId}, 1
      )
    `);
    await tx.execute(sql`
      INSERT INTO academic.arsip_dokumen (
        id, kelas_id, jenis_dokumen, object_key, file_name, file_size, file_type, uploaded_by
      ) VALUES (
        ${ids.archiveDocId}, ${ids.kelasId}, 'dhk', ${objectKey}, 'DHK_RLS.pdf', 128,
        'application/pdf', ${administratorId}
      )
    `);
    await tx.execute(sql`
      INSERT INTO academic.arsip_operasi (
        id, kelas_id, actor_id, operation, archive_id, jenis_dokumen, object_key,
        filename, content_type, size_bytes, content_sha256, state
      ) VALUES (
        ${ids.archiveOpId}, ${ids.kelasId}, ${administratorId}, 'upload', ${ids.archiveDocId},
        'dhk', ${objectKey}, 'DHK_RLS.pdf', 'application/pdf', 128, ${"a".repeat(64)}, 'succeeded'
      )
    `);
    await tx.execute(sql`
      INSERT INTO academic.arsip_ringkasan_kelas (kelas_id, last_changed_at)
      VALUES (${ids.kelasId}, now())
    `);
  });

  return ids;
}

/** Delete committed RLS fixture rows in reverse foreign-key order using the schema owner. */
export async function cleanupPopulatedRlsFixture(
  migrationUrl: string,
  ids: PopulatedRlsFixtureIds,
): Promise<void> {
  const migrationSql = postgres(migrationUrl, { max: 1 });

  try {
    await migrationSql.begin(async (tx) => {
      await tx`DELETE FROM academic.arsip_operasi WHERE id = ${ids.archiveOpId}`;
      await tx`DELETE FROM academic.arsip_dokumen WHERE id = ${ids.archiveDocId}`;
      await tx`DELETE FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ${ids.kelasId}`;
      await tx`DELETE FROM academic.nilai WHERE kelas_id = ${ids.kelasId}`;
      await tx`DELETE FROM academic.kelas_dosen WHERE kelas_id = ${ids.kelasId}`;
      await tx`DELETE FROM academic.kelas_mahasiswa WHERE kelas_id = ${ids.kelasId}`;
      await tx`DELETE FROM academic.kelas WHERE id = ${ids.kelasId}`;
      await tx`DELETE FROM academic.dosen WHERE id = ${ids.dosenId}`;
      await tx`DELETE FROM academic.mahasiswa WHERE id = ${ids.mahasiswaId}`;
      await tx`DELETE FROM academic.mata_kuliah WHERE id = ${ids.mataKuliahId}`;
      await tx`DELETE FROM academic.tahun_ajaran WHERE id = ${ids.tahunAjaranId}`;
      await tx`DELETE FROM academic.program_studi WHERE id = ${ids.programStudiId}`;
    });
  } finally {
    await migrationSql.end({ timeout: 5 });
  }
}
