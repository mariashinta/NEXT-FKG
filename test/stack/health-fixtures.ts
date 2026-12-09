import { randomUUID } from "node:crypto";
import postgres from "postgres";

export type ResetStateSnapshot = {
  stack_id: string;
  maintenance: boolean;
  seed_profile: string | null;
  phase: string;
  updated_at: string;
};

export async function readResetStateSnapshot(
  adminSql: postgres.Sql,
): Promise<ResetStateSnapshot | undefined> {
  const [row] = await adminSql<ResetStateSnapshot[]>`
    SELECT stack_id, maintenance, seed_profile, phase, updated_at::text AS updated_at
    FROM ops.reset_state
    WHERE id = 1
  `;

  return row;
}

export async function ensureResetStateTable(
  adminSql: postgres.Sql,
): Promise<{ createdSchema: boolean; createdTable: boolean }> {
  let createdSchema = false;
  let createdTable = false;

  const [schemaState] = await adminSql<{ exists: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.schemata WHERE schema_name = 'ops'
    ) AS exists
  `;

  if (!schemaState.exists) {
    await adminSql`CREATE SCHEMA ops`;
    createdSchema = true;
  }

  const [tableState] = await adminSql<{ regclass: string | null }[]>`
    SELECT to_regclass('ops.reset_state')::text AS regclass
  `;

  if (!tableState.regclass) {
    await adminSql`
      CREATE TABLE ops.reset_state (
        id smallint PRIMARY KEY,
        stack_id text NOT NULL,
        maintenance boolean NOT NULL DEFAULT false,
        seed_profile text,
        phase text NOT NULL DEFAULT 'idle',
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `;
    createdTable = true;
  }

  return { createdSchema, createdTable };
}

export async function withResetStateRow(
  bootstrapUrl: string,
  operation: (adminSql: postgres.Sql) => Promise<void>,
): Promise<void> {
  const adminSql = postgres(bootstrapUrl, { max: 1 });
  let createdSchema = false;
  let createdTable = false;
  let previousRow: ResetStateSnapshot | undefined;

  try {
    const tableState = await ensureResetStateTable(adminSql);

    createdSchema = tableState.createdSchema;
    createdTable = tableState.createdTable;

    const existingRow = await readResetStateSnapshot(adminSql);

    previousRow = existingRow;

    if (!existingRow) {
      await adminSql`
        INSERT INTO ops.reset_state (id, stack_id, maintenance, seed_profile, phase)
        VALUES (1, ${`test-${randomUUID()}`}, true, 'qa', 'verification')
      `;
    } else {
      await adminSql`UPDATE ops.reset_state SET maintenance = true WHERE id = 1`;
    }

    await operation(adminSql);
  } finally {
    await restoreResetState(adminSql, { createdSchema, createdTable, previousRow });
    await adminSql.end({ timeout: 5 });
  }
}

async function restoreResetState(
  adminSql: postgres.Sql,
  state: {
    createdSchema: boolean;
    createdTable: boolean;
    previousRow: ResetStateSnapshot | undefined;
  },
): Promise<void> {
  if (state.createdTable) {
    await adminSql`DROP TABLE IF EXISTS ops.reset_state`;
  } else if (state.previousRow) {
    const row = state.previousRow;

    await adminSql`
      INSERT INTO ops.reset_state (id, stack_id, maintenance, seed_profile, phase, updated_at)
      VALUES (
        1,
        ${row.stack_id},
        ${row.maintenance},
        ${row.seed_profile},
        ${row.phase},
        ${row.updated_at}::text::timestamptz
      )
      ON CONFLICT (id) DO UPDATE
        SET stack_id = EXCLUDED.stack_id,
            maintenance = EXCLUDED.maintenance,
            seed_profile = EXCLUDED.seed_profile,
            phase = EXCLUDED.phase,
            updated_at = EXCLUDED.updated_at
    `;
  } else {
    await adminSql`DELETE FROM ops.reset_state WHERE id = 1`;
  }

  if (state.createdSchema) {
    await adminSql`DROP SCHEMA IF EXISTS ops`;
  }
}
