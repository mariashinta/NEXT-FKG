import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDatabase, type DatabaseTransaction } from "./database";

const authUserIdSchema = z.uuid();

export async function withIdentityRlsContext<T>(
  authUserId: string,
  operation: (transaction: DatabaseTransaction) => Promise<T>,
): Promise<T> {
  const verifiedId = authUserIdSchema.parse(authUserId);

  return getDatabase().transaction(async (transaction) => {
    await transaction.execute(sql`SELECT set_config('app.user_id', ${verifiedId}, true)`);

    return operation(transaction);
  });
}
