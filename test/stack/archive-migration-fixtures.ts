import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { type DatabaseTransaction } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";

const migrationUrl = z.string().url().parse(process.env.DATABASE_MIGRATION_URL);
const migrationDatabase = postgres(migrationUrl, { max: 1 });

export async function closeArchiveFixtures(): Promise<void> {
  await migrationDatabase.end({ timeout: 5 });
}

type ArchiveKind = "dhk" | "dhun";

type ArchiveFixtureIds = {
  programStudiId: string;
  tahunAjaranId: string;
  mataKuliahId: string;
  kelasId: string;
  administratorId: string;
};

export async function insertArchive(
  transaction: DatabaseTransaction,
  ids: ArchiveFixtureIds,
  kind: ArchiveKind,
  archiveId = randomUUID(),
  createdAt?: string,
): Promise<void> {
  const objectKey = "archive/" + ids.kelasId + "/" + archiveId;
  const fileName = kind === "dhk" ? "DHK.pdf" : "DHUN.pdf";

  if (createdAt) {
    await transaction.execute(sql`
      INSERT INTO academic.arsip_dokumen (
        id, kelas_id, jenis_dokumen, object_key, file_name, file_size, file_type,
        uploaded_by, created_at
      ) VALUES (
        ${archiveId}, ${ids.kelasId}, ${kind}::academic.jenis_arsip, ${objectKey},
        ${fileName}, 1200, 'application/pdf', ${ids.administratorId}, ${createdAt}::timestamptz
      )
    `);

    return;
  }

  await transaction.execute(sql`
    INSERT INTO academic.arsip_dokumen (
      id, kelas_id, jenis_dokumen, object_key, file_name, file_size, file_type, uploaded_by
    ) VALUES (
      ${archiveId}, ${ids.kelasId}, ${kind}::academic.jenis_arsip, ${objectKey},
      ${fileName}, 1200, 'application/pdf', ${ids.administratorId}
    )
  `);
}

export async function insertDeleteOperation(
  transaction: DatabaseTransaction,
  ids: ArchiveFixtureIds,
  archiveId: string,
  requestId = randomUUID(),
): Promise<void> {
  const objectKey = "archive/" + ids.kelasId + "/" + archiveId;

  await transaction.execute(sql`
    INSERT INTO academic.arsip_operasi (
      id, kelas_id, actor_id, operation, archive_id, jenis_dokumen, object_key
    ) VALUES (
      ${requestId}, ${ids.kelasId}, ${ids.administratorId}, 'delete', ${archiveId},
      'dhk', ${objectKey}
    )
  `);
}

export async function withArchiveFixture<Result>(
  administratorId: string,
  operation: (transaction: DatabaseTransaction, ids: ArchiveFixtureIds) => Promise<Result>,
): Promise<Result> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();

  const ids: ArchiveFixtureIds = {
    programStudiId: randomUUID(),
    tahunAjaranId: randomUUID(),
    mataKuliahId: randomUUID(),
    kelasId: randomUUID(),
    administratorId,
  };

  // Reserve a year outside the ranges used by other stack fixtures.
  const startYear = 9998;

  await withIdentityRlsContext(administratorId, async (transaction) => {
    await transaction.execute(sql`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES (${ids.programStudiId}, ${"AR-" + suffix}, 'Prodi Arsip Uji', 'S2', 30)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
      VALUES (${ids.tahunAjaranId}, ${startYear}, ${startYear + 1}, 'Ganjil')
    `);
    await transaction.execute(sql`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES (${ids.mataKuliahId}, ${"MK-" + suffix}, 'Mata Kuliah Arsip Uji', ${ids.programStudiId})
    `);
    await transaction.execute(sql`
      INSERT INTO academic.kelas (
        id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
      ) VALUES (
        ${ids.kelasId}, ${ids.mataKuliahId}, ${ids.tahunAjaranId}, ${ids.programStudiId},
        ${startYear}, ${"Kelas Arsip " + suffix}
      )
    `);
  });

  try {
    return await withIdentityRlsContext(administratorId, (transaction) =>
      operation(transaction, ids),
    );
  } finally {
    await migrationDatabase.begin(async (transaction) => {
      await transaction`DELETE FROM academic.arsip_operasi WHERE kelas_id = ${ids.kelasId}`;
      await transaction`DELETE FROM academic.arsip_dokumen WHERE kelas_id = ${ids.kelasId}`;
      await transaction`DELETE FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ${ids.kelasId}`;
      await transaction`DELETE FROM academic.kelas WHERE id = ${ids.kelasId}`;
      await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${ids.mataKuliahId}`;
      await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${ids.tahunAjaranId}`;
      await transaction`DELETE FROM academic.program_studi WHERE id = ${ids.programStudiId}`;
    });
  }
}
