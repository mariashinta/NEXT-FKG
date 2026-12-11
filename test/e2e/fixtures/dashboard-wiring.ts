import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import postgres from "postgres";
import type { Page } from "@playwright/test";
import type { ArchiveTestEnvironment } from "./class-archive-storage-helpers";
import { deleteTestArchiveObjects } from "./class-archive-storage-helpers";

export type DashboardWiringFixture = {
  suffix: string;
  programId: string;
  semesterGanjilId: string;
  semesterGenapId: string;
  courseId: string;
  activeStudentId: string;
  inactiveStudentId: string;
  classGanjilId: string;
  classGenapId: string;
  classGanjilName: string;
  classGenapName: string;
  previousActiveSemesterIds: string[];
  baselineProgramCount: number;
  baselineActiveStudentCount: number;
  startYear: number;
};

function createFixture(): DashboardWiringFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const startYear = 2300 + (Number.parseInt(randomUUID().slice(0, 8), 16) % 6000);

  return {
    suffix,
    programId: randomUUID(),
    semesterGanjilId: randomUUID(),
    semesterGenapId: randomUUID(),
    courseId: randomUUID(),
    activeStudentId: randomUUID(),
    inactiveStudentId: randomUUID(),
    classGanjilId: randomUUID(),
    classGenapId: randomUUID(),
    classGanjilName: `S2 - DASH-${suffix}-Ganjil`,
    classGenapName: `S2 - DASH-${suffix}-Genap`,
    previousActiveSemesterIds: [],
    baselineProgramCount: 0,
    baselineActiveStudentCount: 0,
    startYear,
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

  throw new Error("Could not allocate unused semester year for dashboard fixture.");
}

export async function seedDashboardWiringFixture(
  environment: ArchiveTestEnvironment,
): Promise<DashboardWiringFixture> {
  const fixture = createFixture();
  const database = postgres(environment.DATABASE_MIGRATION_URL, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      const activeRows = await transaction<{ id: string }[]>`
        SELECT id FROM academic.tahun_ajaran WHERE is_active = true
      `;

      fixture.previousActiveSemesterIds = activeRows.map((row) => row.id);

      const [baseline] = await transaction<{ programCount: number; activeStudentCount: number }[]>`
        SELECT
          (SELECT count(*)::int FROM academic.program_studi) AS "programCount",
          (SELECT count(*)::int FROM academic.mahasiswa WHERE status = 'aktif')
            AS "activeStudentCount"
      `;

      fixture.baselineProgramCount = baseline?.programCount ?? 0;
      fixture.baselineActiveStudentCount = baseline?.activeStudentCount ?? 0;
      fixture.startYear = await findUnusedStartYear(transaction);

      if (fixture.previousActiveSemesterIds.length > 0) {
        await transaction`
          UPDATE academic.tahun_ajaran SET is_active = false
          WHERE id = ANY(${fixture.previousActiveSemesterIds})
        `;
      }

      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (
          ${fixture.programId}, ${`DASH-${fixture.suffix}`},
          ${`Prodi Dashboard ${fixture.suffix}`}, 'S2', 30
        )
      `;
      await transaction`
        INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester, is_active)
        VALUES
          (${fixture.semesterGanjilId}, ${fixture.startYear}, ${fixture.startYear + 1}, 'Ganjil', false),
          (${fixture.semesterGenapId}, ${fixture.startYear}, ${fixture.startYear + 1}, 'Genap', false)
      `;
      await transaction`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES (
          ${fixture.courseId}, ${`MKDASH-${fixture.suffix}`},
          ${`MK Dashboard ${fixture.suffix}`}, ${fixture.programId}
        )
      `;
      await transaction`
        INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id, status)
        VALUES
          (${fixture.activeStudentId}, ${`D1${fixture.suffix}`}, 'Mahasiswa Dashboard Aktif', ${fixture.startYear}, ${fixture.programId}, 'aktif'),
          (${fixture.inactiveStudentId}, ${`D2${fixture.suffix}`}, 'Mahasiswa Dashboard Cuti', ${fixture.startYear}, ${fixture.programId}, 'cuti')
      `;
      await transaction`
        INSERT INTO academic.kelas (
          id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
        ) VALUES
          (${fixture.classGanjilId}, ${fixture.courseId}, ${fixture.semesterGanjilId}, ${fixture.programId}, ${fixture.startYear}, ${fixture.classGanjilName}),
          (${fixture.classGenapId}, ${fixture.courseId}, ${fixture.semesterGenapId}, ${fixture.programId}, ${fixture.startYear}, ${fixture.classGenapName})
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }

  return fixture;
}

export async function activateDashboardFixtureSemesters(
  environment: ArchiveTestEnvironment,
  fixture: DashboardWiringFixture,
): Promise<void> {
  const database = postgres(environment.DATABASE_MIGRATION_URL, { max: 1 });

  try {
    await database`
      UPDATE academic.tahun_ajaran SET is_active = true
      WHERE id IN (${fixture.semesterGanjilId}, ${fixture.semesterGenapId})
    `;
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function cleanupDashboardWiringFixture(
  environment: ArchiveTestEnvironment,
  fixture: DashboardWiringFixture,
): Promise<void> {
  const database = postgres(environment.DATABASE_MIGRATION_URL, { max: 1 });
  const classIds = [fixture.classGanjilId, fixture.classGenapId];

  try {
    const objectRows = await database<{ object_key: string }[]>`
      SELECT object_key FROM academic.arsip_dokumen WHERE kelas_id = ANY(${classIds})
      UNION
      SELECT object_key FROM academic.arsip_operasi WHERE kelas_id = ANY(${classIds})
    `;

    await deleteTestArchiveObjects(
      environment,
      objectRows.map((row) => row.object_key),
    );

    await database.begin(async (transaction) => {
      await transaction`DELETE FROM academic.arsip_operasi WHERE kelas_id = ANY(${classIds})`;
      await transaction`DELETE FROM academic.arsip_dokumen WHERE kelas_id = ANY(${classIds})`;
      await transaction`DELETE FROM academic.arsip_ringkasan_kelas WHERE kelas_id = ANY(${classIds})`;
      await transaction`DELETE FROM academic.kelas WHERE id = ANY(${classIds})`;
      await transaction`
        DELETE FROM academic.mahasiswa
        WHERE id IN (${fixture.activeStudentId}, ${fixture.inactiveStudentId})
      `;
      await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
      await transaction`
        DELETE FROM academic.tahun_ajaran
        WHERE id IN (${fixture.semesterGanjilId}, ${fixture.semesterGenapId})
      `;
      await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`;

      if (fixture.previousActiveSemesterIds.length > 0) {
        await transaction`
          UPDATE academic.tahun_ajaran SET is_active = true
          WHERE id = ANY(${fixture.previousActiveSemesterIds})
        `;
      }
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function denyDashboardCountsRead(
  environment: ArchiveTestEnvironment,
): Promise<() => Promise<void>> {
  const migrationDatabase = postgres(environment.DATABASE_MIGRATION_URL, { max: 1 });
  const runtimeDatabase = postgres(environment.DATABASE_URL, { max: 1 });
  let roleName: string | undefined;

  try {
    const [runtimeRole] = await runtimeDatabase<{ roleName: string }[]>`
      SELECT current_user AS "roleName"
    `;

    roleName = runtimeRole?.roleName;

    if (!roleName) throw new Error("The dashboard runtime database role was unavailable.");

    const quotedRoleName = quoteIdentifier(roleName);

    const [permission] = await migrationDatabase<{ allowed: boolean }[]>`
      SELECT has_table_privilege(${roleName}, 'academic.program_studi', 'SELECT') AS allowed
    `;

    if (!permission?.allowed) {
      throw new Error("The dashboard runtime role must be able to read academic.program_studi.");
    }

    await migrationDatabase.unsafe(
      `REVOKE SELECT ON TABLE academic.program_studi FROM ${quotedRoleName}`,
    );

    let restored = false;

    return async () => {
      if (restored) return;

      const restoreDatabase = postgres(environment.DATABASE_MIGRATION_URL, { max: 1 });

      try {
        await restoreDatabase.unsafe(
          `GRANT SELECT ON TABLE academic.program_studi TO ${quotedRoleName}`,
        );
        restored = true;
      } finally {
        await restoreDatabase.end({ timeout: 5 });
      }
    };
  } catch (error) {
    if (roleName) {
      await migrationDatabase
        .unsafe(`GRANT SELECT ON TABLE academic.program_studi TO ${quoteIdentifier(roleName)}`)
        .catch(() => undefined);
    }

    throw error;
  } finally {
    await Promise.all([migrationDatabase.end({ timeout: 5 }), runtimeDatabase.end({ timeout: 5 })]);
  }
}

function quoteIdentifier(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

export async function captureDashboardState(page: Page, state: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S6-03-dashboard-${state}.png`, fullPage: true });
}
