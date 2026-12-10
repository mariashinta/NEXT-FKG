import { sql } from "drizzle-orm";
import { z } from "zod";
import { WorkGateMaintenanceError, runWithApplicationWorkPermit } from "@/server/system/work-gate";
import { getDatabase, type DatabaseTransaction } from "./database";

const authUserIdSchema = z.uuid();

type IdentityRlsTransactionOptions = {
  isolationLevel?: "repeatable read";
  accessMode?: "read only";
};

export async function withIdentityRlsContext<T>(
  authUserId: string,
  operation: (transaction: DatabaseTransaction) => Promise<T>,
  options?: IdentityRlsTransactionOptions,
): Promise<T> {
  const verifiedId = authUserIdSchema.parse(authUserId);

  return runWithApplicationWorkPermit(
    () =>
      getDatabase().transaction(async (transaction) => {
        await transaction.execute(sql`SELECT set_config('app.user_id', ${verifiedId}, true)`);

        return operation(transaction);
      }, options),
    () => {
      throw new WorkGateMaintenanceError();
    },
  );
}

export async function isIdentityRlsContextActive(
  transaction: DatabaseTransaction,
  authUserId: string,
): Promise<boolean> {
  const verifiedId = authUserIdSchema.safeParse(authUserId);

  if (!verifiedId.success) return false;

  const rows = await transaction.execute<{ actorId: string | null }>(sql`
    SELECT NULLIF(current_setting('app.user_id', true), '')::text AS "actorId"
  `);

  return rows[0]?.actorId?.toLowerCase() === verifiedId.data.toLowerCase();
}
