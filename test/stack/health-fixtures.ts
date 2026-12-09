import { randomUUID } from "node:crypto";
import postgres from "postgres";

type ResetStateSnapshot = {
  maintenance: boolean;
  phase: string;
};

export async function withResetStateRow(
  bootstrapUrl: string,
  operation: (adminSql: postgres.Sql) => Promise<void>,
): Promise<void> {
  const adminSql = postgres(bootstrapUrl, { max: 1 });
  let createdSchema = false;
  let createdTable = false;
  let previousRow: ResetStateSnapshot | undefined;

  try {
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

    const [existingRow] = await adminSql<ResetStateSnapshot[]>`
      SELECT maintenance, phase FROM ops.reset_state WHERE id = 1
    `;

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
    await adminSql`
      INSERT INTO ops.reset_state (id, stack_id, maintenance, phase)
      VALUES (1, 'restored', ${state.previousRow.maintenance}, ${state.previousRow.phase})
      ON CONFLICT (id) DO UPDATE
        SET maintenance = EXCLUDED.maintenance,
            phase = EXCLUDED.phase
    `;
  } else {
    await adminSql`DELETE FROM ops.reset_state WHERE id = 1`;
  }

  if (state.createdSchema) {
    await adminSql`DROP SCHEMA IF EXISTS ops`;
  }
}
