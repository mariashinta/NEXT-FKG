import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { z } from "zod";
import type { ArchiveKind, ArchiveUploadService } from "@/modules/archive";
import type { SeaweedFsArchiveObjectStore } from "@/modules/archive/server";
import type { Administrator } from "@/modules/identity";
import { withIdentityRlsContext } from "@/server/db/identity-context";

const migrationUrl = z.string().url().parse(process.env.DATABASE_MIGRATION_URL);
const migrationDatabase = postgres(migrationUrl, { max: 1 });

export type RemoveStackFixture = {
  programStudiId: string;
  tahunAjaranId: string;
  mataKuliahId: string;
  classAId: string;
  classBId: string;
};

export function getRemoveMigrationDatabase() {
  return migrationDatabase;
}

export async function closeArchiveRemoveFixtures(): Promise<void> {
  await migrationDatabase.end({ timeout: 5 });
}

export async function uploadCompletedArchiveFixture(
  uploadService: ArchiveUploadService,
  administrator: Administrator,
  uploadedKeys: string[],
  input: {
    classId: string;
    kind: ArchiveKind;
    fileName: string;
    fileType: "application/pdf" | "image/png";
    bytes: Uint8Array;
  },
): Promise<{ archiveId: string; requestId: string; objectKey: string }> {
  const requestId = randomUUID();
  const objectKey = `archive/${input.classId}/${requestId}`;
  uploadedKeys.push(objectKey);

  const result = await uploadService.upload(administrator, {
    classId: input.classId,
    kind: input.kind,
    requestId,
    file: new File([new Uint8Array(input.bytes)], input.fileName, { type: input.fileType }),
  });

  if (!result.ok || result.data.status !== "completed") {
    throw new Error(`Expected archive fixture ${input.fileName} to upload.`);
  }

  return { archiveId: result.data.archiveId, requestId, objectKey };
}

export async function withDeletionFailureOnClass(
  classId: string,
  run: () => Promise<void>,
): Promise<void> {
  const validClassId = z.uuid().parse(classId).toLowerCase();
  const suffix = validClassId.replaceAll("-", "");
  const fnName = `fail_archive_del_${suffix}`;
  const trigName = `fail_archive_del_trg_${suffix}`;

  await migrationDatabase.unsafe(`
    CREATE FUNCTION academic.${fnName}() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'Simulated database delete commit failure';
    END;
    $$;
    CREATE TRIGGER ${trigName}
      BEFORE DELETE ON academic.arsip_dokumen
      FOR EACH ROW
      WHEN (OLD.kelas_id = '${validClassId}')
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

export async function withTwoClassArchiveRemoveFixture(
  actor: Administrator,
  objectStore: SeaweedFsArchiveObjectStore,
  startYear: number,
  run: (fixture: RemoveStackFixture, uploadedKeys: string[]) => Promise<void>,
): Promise<void> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();

  const fixture: RemoveStackFixture = {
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
      VALUES (${fixture.programStudiId}, ${`ARD-${suffix}`}, 'Prodi Hapus Stack', 'S2', 25)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
      VALUES (${fixture.tahunAjaranId}, ${startYear}, ${startYear + 1}, 'Ganjil')
    `);
    await transaction.execute(sql`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES (${fixture.mataKuliahId}, ${`MKD-${suffix}`}, 'MK Hapus Stack', ${fixture.programStudiId})
    `);
    await transaction.execute(sql`
      INSERT INTO academic.kelas (
        id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
      ) VALUES
        (${fixture.classAId}, ${fixture.mataKuliahId}, ${fixture.tahunAjaranId}, ${fixture.programStudiId}, ${startYear}, ${`Kelas Hapus A ${suffix}`}),
        (${fixture.classBId}, ${fixture.mataKuliahId}, ${fixture.tahunAjaranId}, ${fixture.programStudiId}, ${startYear}, ${`Kelas Hapus B ${suffix}`})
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
