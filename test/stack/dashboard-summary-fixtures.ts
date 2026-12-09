import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { z } from "zod";
import type { SeaweedFsArchiveObjectStore } from "@/modules/archive/server";
import type { Administrator } from "@/modules/identity";
import { withIdentityRlsContext } from "@/server/db/identity-context";

const migrationUrl = z.string().url().parse(process.env.DATABASE_MIGRATION_URL);
const migrationDatabase = postgres(migrationUrl, { max: 1 });

export type DashboardStackFixture = {
  baselineProgramCount: number;
  baselineActiveStudentCount: number;
  programS2Id: string;
  programPpdgsId: string;
  semesterGanjilId: string;
  semesterGenapId: string;
  semesterInactiveId: string;
  courseS2Id: string;
  coursePpdgsId: string;
  activeStudentAId: string;
  activeStudentBId: string;
  inactiveStudentId: string;
  classGanjilCompleteId: string;
  classGanjilPartialId: string;
  classGenapPartialId: string;
  classInactiveId: string;
  extraProgramIds: string[];
  extraClassIds: string[];
};

export async function closeDashboardSummaryFixtures(): Promise<void> {
  await migrationDatabase.end({ timeout: 5 });
}

function createIds(
  baselineProgramCount: number,
  baselineActiveStudentCount: number,
): DashboardStackFixture {
  return {
    baselineProgramCount,
    baselineActiveStudentCount,
    programS2Id: randomUUID(),
    programPpdgsId: randomUUID(),
    semesterGanjilId: randomUUID(),
    semesterGenapId: randomUUID(),
    semesterInactiveId: randomUUID(),
    courseS2Id: randomUUID(),
    coursePpdgsId: randomUUID(),
    activeStudentAId: randomUUID(),
    activeStudentBId: randomUUID(),
    inactiveStudentId: randomUUID(),
    classGanjilCompleteId: randomUUID(),
    classGanjilPartialId: randomUUID(),
    classGenapPartialId: randomUUID(),
    classInactiveId: randomUUID(),
    extraProgramIds: [],
    extraClassIds: [],
  };
}

async function cleanupFixtureData(
  fixture: DashboardStackFixture,
  previouslyActiveSemesterIds: string[],
): Promise<void> {
  const allClassIds = [
    fixture.classGanjilCompleteId,
    fixture.classGanjilPartialId,
    fixture.classGenapPartialId,
    fixture.classInactiveId,
    ...fixture.extraClassIds,
  ];

  const allProgramIds = [fixture.programS2Id, fixture.programPpdgsId, ...fixture.extraProgramIds];

  const studentIds = [
    fixture.activeStudentAId,
    fixture.activeStudentBId,
    fixture.inactiveStudentId,
  ];

  const semesterIds = [
    fixture.semesterGanjilId,
    fixture.semesterGenapId,
    fixture.semesterInactiveId,
  ];

  await migrationDatabase.begin(async (transaction) => {
    await transaction`DELETE FROM academic.arsip_operasi WHERE kelas_id = ANY(${allClassIds})`;
    await transaction`DELETE FROM academic.arsip_dokumen WHERE kelas_id = ANY(${allClassIds})`;
    await transaction`DELETE FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ANY(${allClassIds})`;
    await transaction`DELETE FROM academic.kelas WHERE id = ANY(${allClassIds})`;
    await transaction`DELETE FROM academic.mahasiswa WHERE id = ANY(${studentIds})`;
    await transaction`DELETE FROM academic.mata_kuliah WHERE id IN (${fixture.courseS2Id}, ${fixture.coursePpdgsId})`;
    await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ANY(${semesterIds})`;
    await transaction`DELETE FROM academic.program_studi WHERE id = ANY(${allProgramIds})`;

    if (previouslyActiveSemesterIds.length > 0) {
      await transaction`
        UPDATE academic.tahun_ajaran
        SET is_active = true
        WHERE id = ANY(${previouslyActiveSemesterIds})
      `;
    }
  });
}

export async function withDashboardSummaryFixture(
  actor: Administrator,
  objectStore: SeaweedFsArchiveObjectStore,
  run: (fixture: DashboardStackFixture, uploadedKeys: string[]) => Promise<void>,
): Promise<void> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const uploadedKeys: string[] = [];

  const activeRows = await migrationDatabase<{ id: string }[]>`
    SELECT id FROM academic.tahun_ajaran WHERE is_active = true
  `;

  const previouslyActiveSemesterIds = activeRows.map((row) => row.id);

  const [baseline] = await migrationDatabase<
    { programCount: number; activeStudentCount: number }[]
  >`
    SELECT
      (SELECT count(*)::int FROM academic.program_studi) AS "programCount",
      (SELECT count(*)::int FROM academic.mahasiswa WHERE status = 'aktif') AS "activeStudentCount"
  `;

  const fixture = createIds(baseline?.programCount ?? 0, baseline?.activeStudentCount ?? 0);

  await withIdentityRlsContext(actor.id, async (transaction) => {
    if (previouslyActiveSemesterIds.length > 0) {
      await transaction.execute(sql`
        UPDATE academic.tahun_ajaran
        SET is_active = false
        WHERE id = ANY(${previouslyActiveSemesterIds})
      `);
    }

    await transaction.execute(sql`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES
        (${fixture.programS2Id}, ${`DS2-${suffix}`}, 'Magister Ilmu Kedokteran Gigi', 'S2', 25),
        (${fixture.programPpdgsId}, ${`DPP-${suffix}`}, 'Konservasi Gigi', 'PPDGS', 15)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester, is_active)
      VALUES
        (${fixture.semesterGanjilId}, 9961, 9962, 'Ganjil', false),
        (${fixture.semesterGenapId}, 9960, 9961, 'Genap', false),
        (${fixture.semesterInactiveId}, 9959, 9960, 'Genap', false)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES
        (${fixture.courseS2Id}, ${`DMKS2-${suffix}`}, 'Metodologi Penelitian', ${fixture.programS2Id}),
        (${fixture.coursePpdgsId}, ${`DMKPP-${suffix}`}, 'Endodontik Lanjut', ${fixture.programPpdgsId})
    `);
    await transaction.execute(sql`
      INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id, status)
      VALUES
        (${fixture.activeStudentAId}, ${`D1${suffix}`}, 'Mahasiswa Aktif A', 2026, ${fixture.programS2Id}, 'aktif'),
        (${fixture.activeStudentBId}, ${`D2${suffix}`}, 'Mahasiswa Aktif B', 2026, ${fixture.programPpdgsId}, 'aktif'),
        (${fixture.inactiveStudentId}, ${`D3${suffix}`}, 'Mahasiswa Cuti', 2025, ${fixture.programS2Id}, 'cuti')
    `);
    await transaction.execute(sql`
      INSERT INTO academic.kelas (
        id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
      ) VALUES
        (${fixture.classGanjilCompleteId}, ${fixture.courseS2Id}, ${fixture.semesterGanjilId}, ${fixture.programS2Id}, 9961, 'S2 - MIKG - 9961'),
        (${fixture.classGanjilPartialId}, ${fixture.coursePpdgsId}, ${fixture.semesterGanjilId}, ${fixture.programPpdgsId}, 9961, 'PPDGS - KONS - 9961'),
        (${fixture.classGenapPartialId}, ${fixture.courseS2Id}, ${fixture.semesterGenapId}, ${fixture.programS2Id}, 9960, 'S2 - MIKG - 9960'),
        (${fixture.classInactiveId}, ${fixture.coursePpdgsId}, ${fixture.semesterInactiveId}, ${fixture.programPpdgsId}, 9959, 'PPDGS - KONS - 9959')
    `);
  });

  try {
    await run(fixture, uploadedKeys);
  } finally {
    for (const key of uploadedKeys) {
      await objectStore.delete(key);
    }

    await cleanupFixtureData(fixture, previouslyActiveSemesterIds);
  }
}
