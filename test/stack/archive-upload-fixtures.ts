import { createHash, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { z } from "zod";
import type { SeaweedFsArchiveObjectStore } from "@/modules/archive/server";
import type { Administrator } from "@/modules/identity";
import { withIdentityRlsContext } from "@/server/db/identity-context";

const migrationUrl = z.string().url().parse(process.env.DATABASE_MIGRATION_URL);
const migrationDatabase = postgres(migrationUrl, { max: 1 });

export type UploadStackFixture = {
  programStudiId: string;
  tahunAjaranId: string;
  mataKuliahId: string;
  classAId: string;
  classBId: string;
};

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function getMigrationDatabase() {
  return migrationDatabase;
}

export async function closeArchiveUploadFixtures(): Promise<void> {
  await migrationDatabase.end({ timeout: 5 });
}

export async function withPublicationFailureOnClass(
  classId: string,
  run: () => Promise<void>,
): Promise<void> {
  const validClassId = z.uuid().parse(classId).toLowerCase();
  const suffix = validClassId.replaceAll("-", "");
  const fnName = `fail_archive_pub_${suffix}`;
  const trigName = `fail_archive_pub_trg_${suffix}`;

  await migrationDatabase.unsafe(`
    CREATE FUNCTION academic.${fnName}() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'Simulated database publication failure';
    END;
    $$;
    CREATE TRIGGER ${trigName}
      BEFORE INSERT ON academic.arsip_dokumen
      FOR EACH ROW
      WHEN (NEW.kelas_id = '${validClassId}')
      EXECUTE FUNCTION academic.${fnName}();
  `);

  try {
    await run();
  } finally {
    await migrationDatabase.unsafe(`
      DROP TRIGGER IF EXISTS ${trigName} ON academic.arsip_dokumen;
      DROP FUNCTION IF EXISTS academic.${fnName}();
    `);
  }
}

export async function withTwoClassArchiveUploadFixture(
  actor: Administrator,
  objectStore: SeaweedFsArchiveObjectStore,
  startYear: number,
  run: (fixture: UploadStackFixture, uploadedKeys: string[]) => Promise<void>,
): Promise<void> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();

  const fixture: UploadStackFixture = {
    programStudiId: randomUUID(),
    tahunAjaranId: randomUUID(),
    mataKuliahId: randomUUID(),
    classAId: randomUUID(),
    classBId: randomUUID(),
  };

  const uploadedKeys: string[] = [];

  await withIdentityRlsContext(actor.id, async (transaction) => {
    await transaction.execute(sql`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES (${fixture.programStudiId}, ${`ARU-${suffix}`}, 'Prodi Unggah Stack', 'S2', 25)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
      VALUES (${fixture.tahunAjaranId}, ${startYear}, ${startYear + 1}, 'Ganjil')
    `);
    await transaction.execute(sql`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES (${fixture.mataKuliahId}, ${`MKU-${suffix}`}, 'MK Unggah Stack', ${fixture.programStudiId})
    `);
    await transaction.execute(sql`
      INSERT INTO academic.kelas (
        id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
      ) VALUES
        (${fixture.classAId}, ${fixture.mataKuliahId}, ${fixture.tahunAjaranId}, ${fixture.programStudiId}, ${startYear}, ${`Kelas A ${suffix}`}),
        (${fixture.classBId}, ${fixture.mataKuliahId}, ${fixture.tahunAjaranId}, ${fixture.programStudiId}, ${startYear}, ${`Kelas B ${suffix}`})
    `);
  });

  try {
    await run(fixture, uploadedKeys);
  } finally {
    for (const key of uploadedKeys) {
      await objectStore.delete(key);
    }

    await migrationDatabase.begin(async (transaction) => {
      await transaction`DELETE FROM academic.arsip_operasi WHERE kelas_id IN (${fixture.classAId}, ${fixture.classBId})`;
      await transaction`DELETE FROM academic.arsip_dokumen WHERE kelas_id IN (${fixture.classAId}, ${fixture.classBId})`;
      await transaction`DELETE FROM academic.arsip_ringkasan_kelas WHERE kelas_id IN (${fixture.classAId}, ${fixture.classBId})`;
      await transaction`DELETE FROM academic.kelas WHERE id IN (${fixture.classAId}, ${fixture.classBId})`;
      await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.mataKuliahId}`;
      await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.tahunAjaranId}`;
      await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programStudiId}`;
    });
  }
}
