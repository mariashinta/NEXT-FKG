import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { closeDatabase, getDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { createQaAdministratorId } from "./master-data-fixtures";
import { cleanupPopulatedRlsFixture, seedPopulatedRlsFixture } from "./rls-boundaries-fixtures";

const stackEnv = z
  .object({
    APP_ENV: z.literal("test"),
    DATABASE_BOOTSTRAP_URL: z.string().url(),
    DATABASE_MIGRATION_URL: z.string().url(),
  })
  .parse(process.env);

const adminSql = postgres(stackEnv.DATABASE_BOOTSTRAP_URL, { max: 1 });

const rlsProtectedTables = [
  "profiles",
  "program_studi",
  "tahun_ajaran",
  "mata_kuliah",
  "mahasiswa",
  "dosen",
  "kelas",
  "kelas_mahasiswa",
  "kelas_dosen",
  "nilai",
  "arsip_dokumen",
  "arsip_operasi",
  "arsip_ringkasan_kelas",
] as const;

const postgresErrorSchema = z
  .object({
    code: z.string().optional(),
    cause: z.object({ code: z.string().optional() }).passthrough().optional(),
  })
  .passthrough();

function extractSqlState(error: Error): string | undefined {
  const parsed = postgresErrorSchema.safeParse(error);

  if (!parsed.success) {
    return undefined;
  }

  return parsed.data.code ?? parsed.data.cause?.code;
}

async function captureWriteSqlState(
  action: () => Promise<Array<Record<string, string>>>,
): Promise<string | undefined> {
  try {
    await action();
    throw new Error("Expected PostgreSQL RLS to reject write operation.");
  } catch (error) {
    if (!(error instanceof Error)) {
      throw new Error("Unexpected non-Error failure.");
    }

    return extractSqlState(error);
  }
}

describe("administrator grants and PostgreSQL RLS policies", () => {
  afterAll(async () => {
    await closeDatabase();
    await adminSql.end({ timeout: 5 });
  });

  it("AC-UMUM.01 enforces non-privileged runtime roles and minimal table grants", async () => {
    const roles = await adminSql<
      Array<{
        rolname: string;
        rolsuper: boolean;
        rolinherit: boolean;
        rolcreaterole: boolean;
        rolcreatedb: boolean;
        rolbypassrls: boolean;
      }>
    >`
      SELECT rolname, rolsuper, rolinherit, rolcreaterole, rolcreatedb, rolbypassrls
      FROM pg_roles
      WHERE rolname IN ('app_runtime', 'app_archive_reconciler', 'app_migrator', 'app_reset_control')
      ORDER BY rolname
    `;

    expect(roles).toHaveLength(4);

    for (const role of roles) {
      expect(role).toMatchObject({
        rolsuper: false,
        rolinherit: false,
        rolcreaterole: false,
        rolcreatedb: false,
        rolbypassrls: false,
      });
    }

    const schemaAcl = await adminSql<Array<{ role: string; has_usage: boolean }>>`
      SELECT role_name AS role,
             has_schema_privilege(role_name, 'academic', 'USAGE') AS has_usage
      FROM unnest(ARRAY['anon', 'authenticated', 'app_runtime']) AS role_name
    `;

    expect(schemaAcl).toEqual([
      { role: "anon", has_usage: false },
      { role: "authenticated", has_usage: false },
      { role: "app_runtime", has_usage: true },
    ]);

    for (const table of rlsProtectedTables) {
      const fullTable = `academic.${table}`;

      const [anonAndAuth] = await adminSql<Array<{ denied: boolean }>>`
        SELECT NOT (
          has_table_privilege('anon', ${fullTable}, 'SELECT, INSERT, UPDATE, DELETE')
          OR has_table_privilege('authenticated', ${fullTable}, 'SELECT, INSERT, UPDATE, DELETE')
        ) AS denied
      `;

      expect(anonAndAuth?.denied).toBe(true);
    }

    const [runtimeMatrix] = await adminSql<
      Array<{
        profiles_select: boolean;
        profiles_mutate: boolean;
        arsip_dok_update: boolean;
        arsip_ops_delete: boolean;
        arsip_ringkasan_delete: boolean;
        migrations_any: boolean;
        reset_any: boolean;
        auth_users_any: boolean;
        attempts_any: boolean;
      }>
    >`
      SELECT
        has_table_privilege('app_runtime', 'academic.profiles', 'SELECT') AS profiles_select,
        has_table_privilege('app_runtime', 'academic.profiles', 'INSERT, UPDATE, DELETE') AS profiles_mutate,
        has_table_privilege('app_runtime', 'academic.arsip_dokumen', 'UPDATE') AS arsip_dok_update,
        has_table_privilege('app_runtime', 'academic.arsip_operasi', 'DELETE') AS arsip_ops_delete,
        has_table_privilege('app_runtime', 'academic.arsip_ringkasan_kelas', 'DELETE') AS arsip_ringkasan_delete,
        has_table_privilege('app_runtime', 'academic.__drizzle_migrations', 'SELECT, INSERT, UPDATE, DELETE') AS migrations_any,
        has_table_privilege('app_runtime', 'ops.reset_state', 'SELECT, INSERT, UPDATE, DELETE') AS reset_any,
        has_table_privilege('app_runtime', 'auth.users', 'SELECT, INSERT, UPDATE, DELETE') AS auth_users_any,
        has_table_privilege('app_runtime', 'public.test_auth_password_attempts', 'SELECT, INSERT, UPDATE, DELETE') AS attempts_any
    `;

    expect(runtimeMatrix).toEqual({
      profiles_select: true,
      profiles_mutate: false,
      arsip_dok_update: false,
      arsip_ops_delete: false,
      arsip_ringkasan_delete: false,
      migrations_any: false,
      reset_any: false,
      auth_users_any: false,
      attempts_any: false,
    });
  });

  it("AC-UMUM.01 blocks unprivileged reads and writes via RLS across all academic tables", async () => {
    const rlsStatus = await adminSql<Array<{ relname: string; relrowsecurity: boolean }>>`
      SELECT c.relname, c.relrowsecurity
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'academic'
        AND c.relkind = 'r'
        AND c.relname = ANY(${[...rlsProtectedTables]})
    `;

    expect(rlsStatus).toHaveLength(rlsProtectedTables.length);
    expect(rlsStatus.every((row) => row.relrowsecurity)).toBe(true);

    const db = getDatabase();
    const administratorId = await createQaAdministratorId();
    const unprivilegedId = randomUUID();
    const fixtureIds = await seedPopulatedRlsFixture(administratorId);

    try {
      for (const table of rlsProtectedTables) {
        const administratorRows = await withIdentityRlsContext(administratorId, (tx) =>
          tx.execute<{ present: number }>(
            sql.raw(`SELECT 1 AS present FROM academic.${table} LIMIT 1`),
          ),
        );

        const noContextRows = await db.execute<{ present: number }>(
          sql.raw(`SELECT 1 AS present FROM academic.${table} LIMIT 1`),
        );

        const nonAdminRows = await withIdentityRlsContext(unprivilegedId, (tx) =>
          tx.execute<{ present: number }>(
            sql.raw(`SELECT 1 AS present FROM academic.${table} LIMIT 1`),
          ),
        );

        expect({ table, count: administratorRows.length }).toEqual({ table, count: 1 });
        expect({ table, rows: noContextRows }).toEqual({ table, rows: [] });
        expect({ table, rows: nonAdminRows }).toEqual({ table, rows: [] });
      }
    } finally {
      await cleanupPopulatedRlsFixture(stackEnv.DATABASE_MIGRATION_URL, fixtureIds);
    }

    const sqlState = await captureWriteSqlState(() =>
      withIdentityRlsContext(unprivilegedId, (tx) =>
        tx.execute<{ id: string }>(sql`
          INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
          VALUES (${randomUUID()}, 'RLS-DENY', 'Ditolak RLS', 'S2', 20)
          RETURNING id
        `),
      ),
    );

    expect(sqlState).toBe("42501");
  });
});
