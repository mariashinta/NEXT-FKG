import { randomUUID } from "node:crypto";
import postgres from "postgres";
import {
  CLASS_B_SEED_PDF_BYTES,
  VALID_PDF_V1_BYTES,
  VALID_PDF_V2_BYTES,
  deleteTestArchiveObjects,
  putTestArchiveObject,
  type ArchiveTestEnvironment,
} from "./class-archive-storage-helpers";

export type ArchiveSummaryWorkspaceFixture = {
  suffix: string;
  semesterGanjilId: string;
  semesterGenapId: string;
  programS2Id: string;
  programS3Id: string;
  courseS2Id: string;
  courseS3Id: string;
  completeClassId: string;
  completeClassName: string;
  partialClassId: string;
  partialClassName: string;
  pendingClassId: string;
  pendingClassName: string;
  objectKeys: string[];
};

export function createArchiveSummaryWorkspaceFixture(): ArchiveSummaryWorkspaceFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();
  const completeClassId = randomUUID();
  const partialClassId = randomUUID();

  return {
    suffix,
    semesterGanjilId: randomUUID(),
    semesterGenapId: randomUUID(),
    programS2Id: randomUUID(),
    programS3Id: randomUUID(),
    courseS2Id: randomUUID(),
    courseS3Id: randomUUID(),
    completeClassId,
    completeClassName: `S2 - ARSUM-${suffix}-2026`,
    partialClassId,
    partialClassName: `S2 - ARSUM-${suffix}-2025`,
    pendingClassId: randomUUID(),
    pendingClassName: `S3 - ARSUM-${suffix}-2026`,
    objectKeys: [
      `archive/${completeClassId}/dhk-${suffix.toLowerCase()}`,
      `archive/${completeClassId}/dhun-${suffix.toLowerCase()}`,
      `archive/${partialClassId}/dhk-${suffix.toLowerCase()}`,
    ],
  };
}

async function findUnusedStartYear(transaction: postgres.TransactionSql): Promise<number> {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidate = 2300 + (Number.parseInt(randomUUID().slice(0, 8), 16) % 6000);

    const [existing] = await transaction`
      SELECT id FROM academic.tahun_ajaran
      WHERE tahun_mulai = ${candidate} AND tahun_selesai = ${candidate + 1}
      LIMIT 1
    `;

    if (!existing) return candidate;
  }

  throw new Error("Could not allocate unused semester year for archive summary fixture.");
}

async function seedFixtureArchiveObjects(
  environment: ArchiveTestEnvironment,
  fixture: ArchiveSummaryWorkspaceFixture,
): Promise<void> {
  await Promise.all([
    putTestArchiveObject(environment, fixture.objectKeys[0], VALID_PDF_V1_BYTES, "application/pdf"),
    putTestArchiveObject(environment, fixture.objectKeys[1], VALID_PDF_V2_BYTES, "application/pdf"),
    putTestArchiveObject(
      environment,
      fixture.objectKeys[2],
      CLASS_B_SEED_PDF_BYTES,
      "application/pdf",
    ),
  ]);
}

export async function seedArchiveSummaryWorkspaceFixture(
  environment: ArchiveTestEnvironment,
  administratorId: string,
  fixture: ArchiveSummaryWorkspaceFixture,
): Promise<{ startYear: number }> {
  await seedFixtureArchiveObjects(environment, fixture);

  const database = postgres(environment.DATABASE_URL, { max: 1 });
  let startYear = 0;

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      startYear = await findUnusedStartYear(transaction);

      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES
          (${fixture.programS2Id}, ${`ARS2-${fixture.suffix}`}, ${`Prodi S2 Rekap ${fixture.suffix}`}, 'S2', 30),
          (${fixture.programS3Id}, ${`ARS3-${fixture.suffix}`}, ${`Prodi S3 Rekap ${fixture.suffix}`}, 'S3', 20)
      `;
      await transaction`
        INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester, is_active)
        VALUES
          (${fixture.semesterGanjilId}, ${startYear}, ${startYear + 1}, 'Ganjil', false),
          (${fixture.semesterGenapId}, ${startYear}, ${startYear + 1}, 'Genap', false)
      `;
      await transaction`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES
          (${fixture.courseS2Id}, ${`MKS2-${fixture.suffix}`}, ${`MK Rekap S2 ${fixture.suffix}`}, ${fixture.programS2Id}),
          (${fixture.courseS3Id}, ${`MKS3-${fixture.suffix}`}, ${`MK Rekap S3 ${fixture.suffix}`}, ${fixture.programS3Id})
      `;
      await transaction`
        INSERT INTO academic.kelas (id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas)
        VALUES
          (${fixture.completeClassId}, ${fixture.courseS2Id}, ${fixture.semesterGanjilId}, ${fixture.programS2Id}, 2026, ${fixture.completeClassName}),
          (${fixture.partialClassId}, ${fixture.courseS2Id}, ${fixture.semesterGenapId}, ${fixture.programS2Id}, 2025, ${fixture.partialClassName}),
          (${fixture.pendingClassId}, ${fixture.courseS3Id}, ${fixture.semesterGanjilId}, ${fixture.programS3Id}, 2026, ${fixture.pendingClassName})
      `;
      await transaction`
        INSERT INTO academic.arsip_dokumen (
          id, kelas_id, jenis_dokumen, object_key, file_name, file_size, file_type, uploaded_by, created_at
        ) VALUES
          (${randomUUID()}, ${fixture.completeClassId}, 'dhk', ${fixture.objectKeys[0]}, 'DHK_Rekap_1.pdf', ${VALID_PDF_V1_BYTES.byteLength}, 'application/pdf', ${administratorId}, '2026-12-09T04:00:00Z'),
          (${randomUUID()}, ${fixture.completeClassId}, 'dhun', ${fixture.objectKeys[1]}, 'DHUN_Rekap_1.pdf', ${VALID_PDF_V2_BYTES.byteLength}, 'application/pdf', ${administratorId}, '2026-12-09T04:30:00Z'),
          (${randomUUID()}, ${fixture.partialClassId}, 'dhk', ${fixture.objectKeys[2]}, 'DHK_Rekap_2.pdf', ${CLASS_B_SEED_PDF_BYTES.byteLength}, 'application/pdf', ${administratorId}, '2026-12-08T10:15:00Z')
      `;
      await transaction`
        INSERT INTO academic.arsip_ringkasan_kelas (kelas_id, last_changed_at)
        VALUES
          (${fixture.completeClassId}, '2026-12-09T04:30:00Z'),
          (${fixture.partialClassId}, '2026-12-08T10:15:00Z')
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }

  return { startYear };
}

export async function cleanupArchiveSummaryWorkspaceFixture(
  environment: ArchiveTestEnvironment,
  fixture: ArchiveSummaryWorkspaceFixture,
): Promise<void> {
  await deleteTestArchiveObjects(environment, fixture.objectKeys);

  const migrationDb = postgres(environment.DATABASE_MIGRATION_URL, { max: 1 });
  const classIds = [fixture.completeClassId, fixture.partialClassId, fixture.pendingClassId];

  try {
    await migrationDb.begin(async (transaction) => {
      await transaction`DELETE FROM academic.arsip_operasi WHERE kelas_id IN ${migrationDb(classIds)}`;
      await transaction`DELETE FROM academic.arsip_dokumen WHERE kelas_id IN ${migrationDb(classIds)}`;
      await transaction`DELETE FROM academic.arsip_ringkasan_kelas WHERE kelas_id IN ${migrationDb(classIds)}`;
      await transaction`DELETE FROM academic.kelas WHERE id IN ${migrationDb(classIds)}`;
      await transaction`
        DELETE FROM academic.mata_kuliah WHERE id IN (${fixture.courseS2Id}, ${fixture.courseS3Id})
      `;
      await transaction`
        DELETE FROM academic.tahun_ajaran WHERE id IN (${fixture.semesterGanjilId}, ${fixture.semesterGenapId})
      `;
      await transaction`
        DELETE FROM academic.program_studi WHERE id IN (${fixture.programS2Id}, ${fixture.programS3Id})
      `;
    });
  } finally {
    await migrationDb.end({ timeout: 5 });
  }
}
