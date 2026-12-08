import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { z } from "zod";
import type { SeaweedFsArchiveObjectStore } from "@/modules/archive/server";
import type { Administrator } from "@/modules/identity";
import { withIdentityRlsContext } from "@/server/db/identity-context";

const migrationUrl = z.string().url().parse(process.env.DATABASE_MIGRATION_URL);
const migrationDatabase = postgres(migrationUrl, { max: 1 });

export type SummaryStackFixture = {
  semesterCurrentGanjilId: string;
  semesterCurrentGenapInactiveId: string;
  semesterOlderGenapId: string;
  programS2Id: string;
  programPpdgsId: string;
  courseS2Id: string;
  coursePpdgsId: string;
  ppdgsCurrentClassId: string;
  tieLowClassId: string;
  tieHighClassId: string;
  s2InactiveGenapClassId: string;
  ppdgsOlderClassId: string;
};

export function getSummaryMigrationDatabase() {
  return migrationDatabase;
}

export async function closeArchiveSummaryFixtures(): Promise<void> {
  await migrationDatabase.end({ timeout: 5 });
}

function createFixtureIds(): SummaryStackFixture {
  const [tieLowClassId, tieHighClassId] = [randomUUID(), randomUUID()].sort();

  return {
    semesterCurrentGanjilId: randomUUID(),
    semesterCurrentGenapInactiveId: randomUUID(),
    semesterOlderGenapId: randomUUID(),
    programS2Id: randomUUID(),
    programPpdgsId: randomUUID(),
    courseS2Id: randomUUID(),
    coursePpdgsId: randomUUID(),
    ppdgsCurrentClassId: randomUUID(),
    tieLowClassId,
    tieHighClassId,
    s2InactiveGenapClassId: randomUUID(),
    ppdgsOlderClassId: randomUUID(),
  };
}

export async function withArchiveSummaryFixture(
  actor: Administrator,
  objectStore: SeaweedFsArchiveObjectStore,
  run: (fixture: SummaryStackFixture, uploadedKeys: string[]) => Promise<void>,
): Promise<void> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const fixture = createFixtureIds();
  const uploadedKeys: string[] = [];

  const classIds = [
    fixture.ppdgsCurrentClassId,
    fixture.tieLowClassId,
    fixture.tieHighClassId,
    fixture.s2InactiveGenapClassId,
    fixture.ppdgsOlderClassId,
  ];

  await withIdentityRlsContext(actor.id, async (transaction) => {
    await transaction.execute(sql`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES
        (${fixture.programS2Id}, ${`ARS2-${suffix}`}, 'Magister Ilmu Kedokteran Gigi', 'S2', 25),
        (${fixture.programPpdgsId}, ${`ARPP-${suffix}`}, 'Konservasi Gigi', 'PPDGS', 15)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester, is_active)
      VALUES
        (${fixture.semesterCurrentGanjilId}, 9971, 9972, 'Ganjil', true),
        (${fixture.semesterCurrentGenapInactiveId}, 9971, 9972, 'Genap', false),
        (${fixture.semesterOlderGenapId}, 9970, 9971, 'Genap', true)
    `);
    await transaction.execute(sql`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES
        (${fixture.courseS2Id}, ${`MKS2-${suffix}`}, 'Metodologi Penelitian', ${fixture.programS2Id}),
        (${fixture.coursePpdgsId}, ${`MKPP-${suffix}`}, 'Endodontik Lanjut', ${fixture.programPpdgsId})
    `);
    await transaction.execute(sql`
      INSERT INTO academic.kelas (
        id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
      ) VALUES
        (${fixture.ppdgsCurrentClassId}, ${fixture.coursePpdgsId}, ${fixture.semesterCurrentGanjilId}, ${fixture.programPpdgsId}, 9971, 'PPDGS - KONS - 9971'),
        (${fixture.tieHighClassId}, ${fixture.courseS2Id}, ${fixture.semesterCurrentGanjilId}, ${fixture.programS2Id}, 9971, 'S2 - MIKG - 9971'),
        (${fixture.tieLowClassId}, ${fixture.courseS2Id}, ${fixture.semesterCurrentGanjilId}, ${fixture.programS2Id}, 9971, 'S2 - MIKG - 9971'),
        (${fixture.s2InactiveGenapClassId}, ${fixture.courseS2Id}, ${fixture.semesterCurrentGenapInactiveId}, ${fixture.programS2Id}, 9971, 'S2 - MIKG - 9971'),
        (${fixture.ppdgsOlderClassId}, ${fixture.coursePpdgsId}, ${fixture.semesterOlderGenapId}, ${fixture.programPpdgsId}, 9970, 'PPDGS - KONS - 9970')
    `);
  });

  try {
    await run(fixture, uploadedKeys);
  } finally {
    for (const key of uploadedKeys) {
      await objectStore.delete(key);
    }

    await migrationDatabase.begin(async (transaction) => {
      await transaction`DELETE FROM academic.arsip_operasi WHERE kelas_id = ANY(${classIds})`;
      await transaction`DELETE FROM academic.arsip_dokumen WHERE kelas_id = ANY(${classIds})`;
      await transaction`DELETE FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ANY(${classIds})`;
      await transaction`DELETE FROM academic.kelas WHERE id = ANY(${classIds})`;
      await transaction`DELETE FROM academic.mata_kuliah WHERE id IN (${fixture.courseS2Id}, ${fixture.coursePpdgsId})`;
      await transaction`DELETE FROM academic.tahun_ajaran WHERE id IN (${fixture.semesterCurrentGanjilId}, ${fixture.semesterCurrentGenapInactiveId}, ${fixture.semesterOlderGenapId})`;
      await transaction`DELETE FROM academic.program_studi WHERE id IN (${fixture.programS2Id}, ${fixture.programPpdgsId})`;
    });
  }
}
