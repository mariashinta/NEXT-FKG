import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import postgres from "postgres";
import type { Page } from "@playwright/test";
import type { ArchiveTestEnvironment } from "./class-archive-storage-helpers";

export type DashboardShortcutFixture = {
  courseId: string;
  newerSemesterId: string;
  olderSemesterId: string;
  previousActiveSemesterIds: string[];
  programId: string;
  suffix: string;
  targetClassId: string;
  targetCohortYear: number;
};

const generatedClassCount = 29;
const targetCohortYear = 2098;

function createFixture(): DashboardShortcutFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();

  return {
    courseId: randomUUID(),
    newerSemesterId: randomUUID(),
    olderSemesterId: randomUUID(),
    previousActiveSemesterIds: [],
    programId: randomUUID(),
    suffix,
    targetClassId: randomUUID(),
    targetCohortYear,
  };
}

async function findUnusedStartYear(
  transaction: postgres.TransactionSql,
  suffix: string,
): Promise<number> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const candidate = 2400 + (Number.parseInt(randomUUID().slice(0, 8), 16) % 500);

    const [existing] = await transaction`
      SELECT id FROM academic.tahun_ajaran
      WHERE semester = 'Ganjil' AND tahun_mulai IN (${candidate}, ${candidate + 1})
      LIMIT 1
    `;

    if (!existing) return candidate;
  }

  throw new Error(`Could not allocate unused semester years for shortcut fixture ${suffix}.`);
}

export async function seedDashboardShortcutFixture(
  environment: ArchiveTestEnvironment,
): Promise<DashboardShortcutFixture> {
  const fixture = createFixture();
  const database = postgres(environment.DATABASE_MIGRATION_URL, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      const activeRows = await transaction<{ id: string }[]>`
        SELECT id FROM academic.tahun_ajaran WHERE is_active = true
      `;

      fixture.previousActiveSemesterIds = activeRows.map((row) => row.id);

      if (fixture.previousActiveSemesterIds.length > 0) {
        await transaction`
          UPDATE academic.tahun_ajaran SET is_active = false
          WHERE id = ANY(${fixture.previousActiveSemesterIds})
        `;
      }

      const startYear = await findUnusedStartYear(transaction, fixture.suffix);

      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (
          ${fixture.programId}, ${`SHORT-${fixture.suffix}`},
          ${`Prodi Shortcut ${fixture.suffix}`}, 'S2', 30
        )
      `;
      await transaction`
        INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester, is_active)
        VALUES
          (${fixture.olderSemesterId}, ${startYear}, ${startYear + 1}, 'Ganjil', true),
          (${fixture.newerSemesterId}, ${startYear + 1}, ${startYear + 2}, 'Ganjil', true)
      `;
      await transaction`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES (
          ${fixture.courseId}, ${`MKSHORT-${fixture.suffix}`},
          ${`MK Shortcut ${fixture.suffix}`}, ${fixture.programId}
        )
      `;
      await transaction`
        INSERT INTO academic.kelas (
          id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
        ) VALUES (
          ${randomUUID()}, ${fixture.courseId}, ${fixture.olderSemesterId},
          ${fixture.programId}, ${startYear}, ${`S2 - SHORT-${fixture.suffix}-OLD`}
        )
      `;

      for (let index = 0; index < generatedClassCount; index += 1) {
        await transaction`
          INSERT INTO academic.kelas (
            id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
          ) VALUES (
            ${randomUUID()}, ${fixture.courseId}, ${fixture.newerSemesterId},
            ${fixture.programId}, ${startYear + 1},
            ${`S2 - SHORT-${fixture.suffix}-${String(index + 1).padStart(2, "0")}`}
          )
        `;
      }

      await transaction`
        INSERT INTO academic.kelas (
          id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
        ) VALUES (
          ${fixture.targetClassId}, ${fixture.courseId}, ${fixture.newerSemesterId},
          ${fixture.programId}, ${fixture.targetCohortYear},
          ${`ZZZ - SHORT-${fixture.suffix} - TARGET`}
        )
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }

  return fixture;
}

export async function cleanupDashboardShortcutFixture(
  environment: ArchiveTestEnvironment,
  fixture: DashboardShortcutFixture,
): Promise<void> {
  const database = postgres(environment.DATABASE_MIGRATION_URL, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`
        DELETE FROM academic.kelas
        WHERE tahun_ajaran_id IN (${fixture.newerSemesterId}, ${fixture.olderSemesterId})
      `;
      await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
      await transaction`
        DELETE FROM academic.tahun_ajaran
        WHERE id IN (${fixture.newerSemesterId}, ${fixture.olderSemesterId})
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

export async function denyClassPickerRead(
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

    if (!roleName) throw new Error("The shortcut runtime database role was unavailable.");

    const quotedRoleName = quoteIdentifier(roleName);

    const [permission] = await migrationDatabase<{ allowed: boolean }[]>`
      SELECT has_table_privilege(${roleName}, 'academic.kelas', 'SELECT') AS allowed
    `;

    if (!permission?.allowed) {
      throw new Error("The shortcut runtime role must be able to read academic.kelas.");
    }

    await migrationDatabase.unsafe(`REVOKE SELECT ON TABLE academic.kelas FROM ${quotedRoleName}`);

    let restored = false;

    return async () => {
      if (restored) return;

      const restoreDatabase = postgres(environment.DATABASE_MIGRATION_URL, { max: 1 });

      try {
        await restoreDatabase.unsafe(`GRANT SELECT ON TABLE academic.kelas TO ${quotedRoleName}`);
        restored = true;
      } finally {
        await restoreDatabase.end({ timeout: 5 });
      }
    };
  } catch (error) {
    if (roleName) {
      await migrationDatabase
        .unsafe(`GRANT SELECT ON TABLE academic.kelas TO ${quoteIdentifier(roleName)}`)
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

export async function captureClassShortcutState(page: Page, state: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S6-04-class-shortcut-${state}.png`, fullPage: true });
}
