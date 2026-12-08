import { randomUUID } from "node:crypto";
import postgres from "postgres";
import {
  CLASS_B_SEED_PDF_BYTES,
  deleteTestArchiveObjects,
  putTestArchiveObject,
  type ArchiveTestEnvironment,
} from "./class-archive-storage-helpers";

export type ClassArchiveWiringFixture = {
  suffix: string;
  programId: string;
  semesterId: string;
  courseId: string;
  classAId: string;
  classAName: string;
  classBId: string;
  classBName: string;
  classBSeedArchiveId: string;
  classBSeedFileName: string;
  classBSeedObjectKey: string;
};

export function createClassArchiveWiringFixture(): ClassArchiveWiringFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const classBId = randomUUID();
  const classBRequestId = randomUUID();

  return {
    suffix,
    programId: randomUUID(),
    semesterId: randomUUID(),
    courseId: randomUUID(),
    classAId: randomUUID(),
    classAName: `S2 - ARW-${suffix}-A - 2026`,
    classBId,
    classBName: `S2 - ARW-${suffix}-B - 2026`,
    classBSeedArchiveId: randomUUID(),
    classBSeedFileName: `DHK_Kelas_B_${suffix}.pdf`,
    classBSeedObjectKey: `archive/${classBId.toLowerCase()}/${classBRequestId.toLowerCase()}`,
  };
}

async function findUnusedSemesterYear(transaction: postgres.TransactionSql): Promise<number> {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidate = 2200 + (Number.parseInt(randomUUID().slice(0, 8), 16) % 6500);

    const [existing] = await transaction`
      SELECT id FROM academic.tahun_ajaran
      WHERE tahun_mulai = ${candidate} AND tahun_selesai = ${candidate + 1}
        AND semester = 'Ganjil'
      LIMIT 1
    `;

    if (!existing) return candidate;
  }

  throw new Error("Could not allocate unused semester year for archive wiring fixture.");
}

export async function seedClassArchiveWiringFixture(
  environment: ArchiveTestEnvironment,
  administratorId: string,
  fixture: ClassArchiveWiringFixture,
): Promise<void> {
  await putTestArchiveObject(
    environment,
    fixture.classBSeedObjectKey,
    CLASS_B_SEED_PDF_BYTES,
    "application/pdf",
  );

  const database = postgres(environment.DATABASE_URL, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      const startYear = await findUnusedSemesterYear(transaction);

      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (${fixture.programId}, ${`ARW-${fixture.suffix}`}, ${`Prodi Arsip ${fixture.suffix}`}, 'S2', 30)
      `;
      await transaction`
        INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
        VALUES (${fixture.semesterId}, ${startYear}, ${startYear + 1}, 'Ganjil')
      `;
      await transaction`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES (${fixture.courseId}, ${`MKA-${fixture.suffix}`}, ${`MK Arsip ${fixture.suffix}`}, ${fixture.programId})
      `;
      await transaction`
        INSERT INTO academic.kelas (id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas)
        VALUES
          (${fixture.classAId}, ${fixture.courseId}, ${fixture.semesterId}, ${fixture.programId}, 2026, ${fixture.classAName}),
          (${fixture.classBId}, ${fixture.courseId}, ${fixture.semesterId}, ${fixture.programId}, 2026, ${fixture.classBName})
      `;
      await transaction`
        INSERT INTO academic.arsip_dokumen (
          id, kelas_id, jenis_dokumen, object_key, file_name, file_size, file_type, uploaded_by
        ) VALUES (
          ${fixture.classBSeedArchiveId}, ${fixture.classBId}, 'dhk', ${fixture.classBSeedObjectKey},
          ${fixture.classBSeedFileName}, ${CLASS_B_SEED_PDF_BYTES.byteLength}, 'application/pdf', ${administratorId}
        )
      `;
      await transaction`
        INSERT INTO academic.arsip_ringkasan_kelas (kelas_id, last_changed_at)
        VALUES (${fixture.classBId}, now())
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function cleanupClassArchiveWiringFixture(
  environment: ArchiveTestEnvironment,
  fixture: ClassArchiveWiringFixture,
  extraObjectKeys: string[],
): Promise<void> {
  const migrationDb = postgres(environment.DATABASE_MIGRATION_URL, { max: 1 });

  try {
    const rows = await migrationDb<{ object_key: string }[]>`
      SELECT object_key FROM academic.arsip_operasi
      WHERE kelas_id IN (${fixture.classAId}, ${fixture.classBId})
    `;

    const allKeys = new Set([
      fixture.classBSeedObjectKey,
      ...extraObjectKeys,
      ...rows.map((row) => row.object_key),
    ]);

    await deleteTestArchiveObjects(environment, allKeys);

    await migrationDb.begin(async (transaction) => {
      await transaction`
        DELETE FROM academic.arsip_operasi WHERE kelas_id IN (${fixture.classAId}, ${fixture.classBId})
      `;
      await transaction`
        DELETE FROM academic.arsip_dokumen WHERE kelas_id IN (${fixture.classAId}, ${fixture.classBId})
      `;
      await transaction`
        DELETE FROM academic.arsip_ringkasan_kelas WHERE kelas_id IN (${fixture.classAId}, ${fixture.classBId})
      `;
      await transaction`
        DELETE FROM academic.kelas WHERE id IN (${fixture.classAId}, ${fixture.classBId})
      `;
      await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
      await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;
      await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`;
    });
  } finally {
    await migrationDb.end({ timeout: 5 });
  }
}
