import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createSeaweedFsArchiveObjectStoreFromEnvironment } from "@/modules/archive/server";
import { createDashboardService } from "@/modules/dashboard";
import { PostgresDashboardRepository } from "@/modules/dashboard/server";
import { findAdministratorByVerifiedAuthUserId, type Administrator } from "@/modules/identity";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import {
  closeDashboardSummaryFixtures,
  withDashboardSummaryFixture,
} from "./dashboard-summary-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;

const dashboardService = createDashboardService(new PostgresDashboardRepository());
const objectStore = createSeaweedFsArchiveObjectStoreFromEnvironment();

function quoteIdentifier(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

async function withRevokedRuntimeSelect(table: string, run: () => Promise<void>): Promise<void> {
  const migrationDatabase = postgres(process.env.DATABASE_MIGRATION_URL ?? "", { max: 1 });
  const runtimeDatabase = postgres(process.env.DATABASE_URL ?? "", { max: 1 });
  let roleName: string | undefined;

  try {
    const [runtimeRole] = await runtimeDatabase<{ roleName: string }[]>`
      SELECT current_user AS "roleName"
    `;

    roleName = runtimeRole?.roleName;

    if (!roleName) throw new Error("The dashboard runtime role was unavailable.");

    await migrationDatabase.unsafe(
      `REVOKE SELECT ON TABLE ${table} FROM ${quoteIdentifier(roleName)}`,
    );

    try {
      await run();
    } finally {
      await migrationDatabase.unsafe(
        `GRANT SELECT ON TABLE ${table} TO ${quoteIdentifier(roleName)}`,
      );
    }
  } finally {
    await Promise.all([migrationDatabase.end({ timeout: 5 }), runtimeDatabase.end({ timeout: 5 })]);
  }
}

async function activateFixtureSemesters(
  admin: Administrator,
  semesterIds: readonly string[],
): Promise<void> {
  await withIdentityRlsContext(admin.id, async (transaction) => {
    await transaction.execute(sql`
      UPDATE academic.tahun_ajaran
      SET is_active = true
      WHERE id IN (${sql.join(
        semesterIds.map((id) => sql`${id}`),
        sql`, `,
      )})
    `);
  });
}

describe("dashboard section isolation PostgreSQL integration", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    const resolved = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!resolved) throw new Error("The QA user must have an Administrator profile.");

    administrator = resolved;
  });

  afterAll(async () => {
    await closeDatabase();
    await closeDashboardSummaryFixtures();
  });

  it("AC-UI-001.03 keeps counts and archive completeness when the class read fails", async () => {
    await withDashboardSummaryFixture(administrator, objectStore, async (fixture) => {
      await activateFixtureSemesters(administrator, [
        fixture.semesterGanjilId,
        fixture.semesterGenapId,
      ]);

      await withRevokedRuntimeSelect("academic.kelas_dosen", async () => {
        const result = await dashboardService.getOperationalSummary(administrator);

        expect(result).toMatchObject({
          ok: true,
          data: {
            activeClassCount: 3,
            classes: {
              ok: false,
              error: {
                code: "CLASSES_UNAVAILABLE",
                message: "Daftar kelas semester aktif belum dapat dimuat. Silakan coba lagi.",
              },
            },
            archive: {
              ok: true,
              data: { classCount: 3, dhkUploaded: 0, dhunUploaded: 0, completeClassCount: 0 },
            },
          },
        });
      });
    });
  }, 30_000);

  it("AC-UI-001.03 selects the first three classes with the class list PostgreSQL order", async () => {
    await withDashboardSummaryFixture(administrator, objectStore, async (fixture) => {
      const lecturerIds = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];

      try {
        await activateFixtureSemesters(administrator, [
          fixture.semesterGanjilId,
          fixture.semesterGenapId,
        ]);

        const extraClassId = randomUUID();

        fixture.extraClassIds.push(extraClassId);

        await withIdentityRlsContext(administrator.id, async (transaction) => {
          await transaction.execute(sql`
            UPDATE academic.kelas
            SET nama_kelas = CASE id
              WHEN ${fixture.classGanjilCompleteId} THEN 'aula - MIKG - 9031'
              WHEN ${fixture.classGanjilPartialId} THEN 'Bima - KONS - 9031'
              WHEN ${fixture.classGenapPartialId} THEN 'Citra - MIKG - 9030'
            END
            WHERE id IN (
              ${fixture.classGanjilCompleteId}, ${fixture.classGanjilPartialId},
              ${fixture.classGenapPartialId}
            )
          `);
          await transaction.execute(sql`
            INSERT INTO academic.kelas (
              id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
            ) VALUES (
              ${extraClassId}, ${fixture.courseS2Id}, ${fixture.semesterGenapId},
              ${fixture.programS2Id}, 9030, 'Zeta - MIKG - 9030'
            )
          `);
          await transaction.execute(sql`
            INSERT INTO academic.dosen (id, nip, nama, departemen)
            VALUES
              (${lecturerIds[0]}, '910000000000000001', 'drg. Pengampu Satu', 'Konservasi'),
              (${lecturerIds[1]}, '910000000000000002', 'drg. Pengampu Dua', 'Konservasi'),
              (${lecturerIds[2]}, '910000000000000003', 'drg. Pengampu Tiga', 'Konservasi'),
              (${lecturerIds[3]}, '910000000000000004', 'drg. PJMK Empat', 'Konservasi')
          `);
          await transaction.execute(sql`
            INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
            VALUES
              (${fixture.classGanjilCompleteId}, ${lecturerIds[0]}, 'pengampu'),
              (${fixture.classGanjilCompleteId}, ${lecturerIds[1]}, 'pengampu'),
              (${fixture.classGanjilCompleteId}, ${lecturerIds[2]}, 'pengampu'),
              (${fixture.classGanjilCompleteId}, ${lecturerIds[3]}, 'pjmk')
          `);
        });

        const expectedRows = await withIdentityRlsContext(administrator.id, (transaction) =>
          transaction.execute<{ id: string }>(sql`
            SELECT kelas.id
            FROM academic.kelas AS kelas
            INNER JOIN academic.tahun_ajaran AS semester
              ON semester.id = kelas.tahun_ajaran_id
            WHERE semester.is_active = true
            ORDER BY kelas.nama_kelas ASC, kelas.id ASC
            LIMIT 3
          `),
        );

        const result = await dashboardService.getOperationalSummary(administrator);

        expect(result.ok).toBe(true);

        if (!result.ok || !result.data.classes.ok) {
          throw new Error("Expected active class rows to be available.");
        }

        expect(result.data.classes.data.map((row) => row.id)).toEqual(
          expectedRows.map((row) => row.id),
        );
        expect(result.data.classes.data.map((row) => row.name)).toEqual([
          "aula - MIKG - 9031",
          "Bima - KONS - 9031",
          "Citra - MIKG - 9030",
        ]);
        expect(result.data.classes.data[0]).toMatchObject({
          name: "aula - MIKG - 9031",
          pjmkName: "drg. PJMK Empat",
        });
      } finally {
        await withIdentityRlsContext(administrator.id, async (transaction) => {
          await transaction.execute(sql`
            DELETE FROM academic.kelas_dosen
            WHERE dosen_id IN (${sql.join(
              lecturerIds.map((lecturerId) => sql`${lecturerId}`),
              sql`, `,
            )})
          `);
          await transaction.execute(sql`
            DELETE FROM academic.dosen
            WHERE id IN (${sql.join(
              lecturerIds.map((lecturerId) => sql`${lecturerId}`),
              sql`, `,
            )})
          `);
        });
      }
    });
  }, 30_000);
});
