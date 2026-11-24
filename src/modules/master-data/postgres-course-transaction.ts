import "server-only";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import type { DatabaseTransaction } from "@/server/db/database";
import { courseDatabaseError } from "./postgres-course-mapping";
import type { UUID } from "./types";

export async function withCourseRlsContext<T>(
  actorId: UUID,
  operation: (transaction: DatabaseTransaction) => Promise<T>,
  foreignKeyCode: "MASTER_IN_USE" | "VALIDATION_ERROR" = "MASTER_IN_USE",
): Promise<T> {
  try {
    return await withIdentityRlsContext(actorId, operation);
  } catch (cause) {
    throw courseDatabaseError(cause, foreignKeyCode);
  }
}
