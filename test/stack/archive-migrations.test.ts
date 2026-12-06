import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { closeDatabase, type DatabaseTransaction } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { createQaAdministratorId, expectPostgresError } from "./master-data-fixtures";

const reconcilerUrl = z.string().url().parse(process.env.ARCHIVE_RECONCILER_DATABASE_URL);
const migrationUrl = z.string().url().parse(process.env.DATABASE_MIGRATION_URL);
const reconcilerDatabase = postgres(reconcilerUrl, { max: 1 });
const migrationDatabase = postgres(migrationUrl, { max: 1 });

type ArchiveKind = "dhk" | "dhun";

type ArchiveFixtureIds = {
  programStudiId: string;
  tahunAjaranId: string;
  mataKuliahId: string;
  kelasId: string;
};

let administratorId: string;

async function insertArchive(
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
        ${fileName}, 1200, 'application/pdf', ${administratorId}, ${createdAt}::timestamptz
      )
    `);

    return;
  }

  await transaction.execute(sql`
    INSERT INTO academic.arsip_dokumen (
      id, kelas_id, jenis_dokumen, object_key, file_name, file_size, file_type, uploaded_by
    ) VALUES (
      ${archiveId}, ${ids.kelasId}, ${kind}::academic.jenis_arsip, ${objectKey},
      ${fileName}, 1200, 'application/pdf', ${administratorId}
    )
  `);
}

async function insertDeleteOperation(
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
      ${requestId}, ${ids.kelasId}, ${administratorId}, 'delete', ${archiveId},
      'dhk', ${objectKey}
    )
  `);
}

async function withArchiveFixture<Result>(
  operation: (transaction: DatabaseTransaction, ids: ArchiveFixtureIds) => Promise<Result>,
): Promise<Result> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();

  const ids: ArchiveFixtureIds = {
    programStudiId: randomUUID(),
    tahunAjaranId: randomUUID(),
    mataKuliahId: randomUUID(),
    kelasId: randomUUID(),
  };

  const startYear = 1000 + (Number.parseInt(suffix.slice(0, 4), 16) % 8000);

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

describe("archive database migrations", () => {
  beforeAll(async () => {
    administratorId = await createQaAdministratorId();
  });

  afterAll(async () => {
    await closeDatabase();
    await reconcilerDatabase.end({ timeout: 5 });
    await migrationDatabase.end({ timeout: 5 });
  });

  it("AC-AR-003.05 and AC-AR-004.03 preserve and order multiple records per kind", async () => {
    await withArchiveFixture(async (transaction, ids) => {
      const archiveIds = {
        dhkFirst: randomUUID(),
        dhkLatest: randomUUID(),
        dhunFirst: randomUUID(),
        dhunLatest: randomUUID(),
      };

      await insertArchive(transaction, ids, "dhk", archiveIds.dhkFirst, "2026-12-01T00:00:00Z");
      await insertArchive(transaction, ids, "dhk", archiveIds.dhkLatest, "2026-12-02T00:00:00Z");
      await insertArchive(transaction, ids, "dhun", archiveIds.dhunFirst, "2026-12-03T00:00:00Z");
      await insertArchive(transaction, ids, "dhun", archiveIds.dhunLatest, "2026-12-04T00:00:00Z");

      const history = await transaction.execute<{ id: string; kind: string }>(sql`
        SELECT id, jenis_dokumen AS kind
        FROM academic.arsip_dokumen
        WHERE kelas_id = ${ids.kelasId}
        ORDER BY created_at DESC, id DESC
      `);

      expect(history).toEqual([
        { id: archiveIds.dhunLatest, kind: "dhun" },
        { id: archiveIds.dhunFirst, kind: "dhun" },
        { id: archiveIds.dhkLatest, kind: "dhk" },
        { id: archiveIds.dhkFirst, kind: "dhk" },
      ]);
    });
  });

  it("AC-AR-003.04 commits the archive timestamp with publication history atomically", async () => {
    await withArchiveFixture(async (transaction, ids) => {
      const archiveId = randomUUID();
      const objectKey = "archive/" + ids.kelasId + "/" + archiveId;

      await expect(
        transaction.transaction(async (publication) => {
          await insertArchive(publication, ids, "dhk", archiveId);
          await publication.execute(sql`
            INSERT INTO academic.arsip_ringkasan_kelas (kelas_id, last_changed_at)
            VALUES (${ids.kelasId}, now())
            ON CONFLICT (kelas_id)
            DO UPDATE SET last_changed_at = EXCLUDED.last_changed_at
          `);
          throw new Error("cancel archive publication");
        }),
      ).rejects.toThrow("cancel archive publication");

      const [rolledBack] = await transaction.execute<{ entries: number; summaries: number }>(sql`
        SELECT
          (SELECT count(*)::int FROM academic.arsip_dokumen WHERE id = ${archiveId}) AS entries,
          (SELECT count(*)::int FROM academic.arsip_ringkasan_kelas
            WHERE kelas_id = ${ids.kelasId}) AS summaries
      `);

      expect(rolledBack).toEqual({ entries: 0, summaries: 0 });

      await transaction.transaction(async (publication) => {
        await insertArchive(publication, ids, "dhk", archiveId);
        await publication.execute(sql`
          INSERT INTO academic.arsip_ringkasan_kelas (kelas_id, last_changed_at)
          VALUES (${ids.kelasId}, now())
          ON CONFLICT (kelas_id)
          DO UPDATE SET last_changed_at = EXCLUDED.last_changed_at
        `);
      });

      const [published] = await transaction.execute<{
        entries: number;
        timestampMatches: boolean;
        objectKey: string;
      }>(sql`
        SELECT
          (SELECT count(*)::int FROM academic.arsip_dokumen WHERE id = ${archiveId}) AS entries,
          (SELECT document.created_at = summary.last_changed_at
            FROM academic.arsip_dokumen AS document
            JOIN academic.arsip_ringkasan_kelas AS summary USING (kelas_id)
            WHERE document.id = ${archiveId}) AS "timestampMatches",
          (SELECT document.object_key
            FROM academic.arsip_dokumen AS document WHERE document.id = ${archiveId}) AS "objectKey"
      `);

      expect(published).toEqual({ entries: 1, timestampMatches: true, objectKey });
    });
  });

  it("AC-AR-004.04 enforces one pending delete per archive entry", async () => {
    await withArchiveFixture(async (transaction, ids) => {
      const archiveId = randomUUID();
      const firstRequestId = randomUUID();

      await insertArchive(transaction, ids, "dhk", archiveId);
      await insertDeleteOperation(transaction, ids, archiveId, firstRequestId);

      await expectPostgresError(transaction, "23505", async (savepoint) => {
        await insertDeleteOperation(savepoint, ids, archiveId);
      });
      await expectPostgresError(transaction, "23505", async (savepoint) => {
        await insertDeleteOperation(savepoint, ids, randomUUID(), firstRequestId);
      });

      await transaction.execute(sql`
        UPDATE academic.arsip_operasi
        SET state = 'failed'
        WHERE id = ${firstRequestId}
      `);
      await insertDeleteOperation(transaction, ids, archiveId);

      const [pending] = await transaction.execute<{ count: number }>(sql`
        SELECT count(*)::int AS count
        FROM academic.arsip_operasi
        WHERE archive_id = ${archiveId} AND operation = 'delete' AND state = 'pending'
      `);

      expect(pending?.count).toBe(1);
    });
  });

  it("SEC-04 limits archive rows to administrator context and recovery grants", async () => {
    const [role] = await reconcilerDatabase`
      SELECT current_user AS role, rolbypassrls AS bypass_rls, rolsuper AS superuser
      FROM pg_roles
      WHERE rolname = current_user
    `;

    expect(role).toEqual({
      role: "app_archive_reconciler",
      bypass_rls: false,
      superuser: false,
    });

    const [permissions] = await reconcilerDatabase`
      SELECT
        has_table_privilege(current_user, 'academic.arsip_operasi', 'SELECT') AS reads_operations,
        has_table_privilege(current_user, 'academic.arsip_operasi', 'UPDATE') AS updates_operations,
        has_table_privilege(current_user, 'academic.arsip_dokumen', 'INSERT') AS inserts_history,
        has_table_privilege(current_user, 'academic.arsip_dokumen', 'UPDATE') AS updates_history,
        has_table_privilege(current_user, 'academic.arsip_ringkasan_kelas', 'UPDATE') AS updates_summary,
        has_table_privilege(current_user, 'academic.kelas', 'SELECT') AS reads_classes,
        has_table_privilege(current_user, 'academic.profiles', 'SELECT') AS reads_profiles
    `;

    expect(permissions).toEqual({
      reads_operations: true,
      updates_operations: true,
      inserts_history: true,
      updates_history: false,
      updates_summary: true,
      reads_classes: false,
      reads_profiles: false,
    });

    await withArchiveFixture(async (transaction, ids) => {
      await insertArchive(transaction, ids, "dhk");
      await transaction.execute(sql`SELECT set_config('app.user_id', '', true)`);

      const [hidden] = await transaction.execute<{ count: number }>(sql`
        SELECT count(*)::int AS count
        FROM academic.arsip_dokumen
        WHERE kelas_id = ${ids.kelasId}
      `);

      expect(hidden?.count).toBe(0);
      await expectPostgresError(transaction, "42501", async (savepoint) => {
        await insertArchive(savepoint, ids, "dhun");
      });

      await transaction.execute(sql`SELECT set_config('app.user_id', ${administratorId}, true)`);

      const [visible] = await transaction.execute<{ count: number }>(sql`
        SELECT count(*)::int AS count
        FROM academic.arsip_dokumen
        WHERE kelas_id = ${ids.kelasId}
      `);

      expect(visible?.count).toBe(1);
    });
  });
});
