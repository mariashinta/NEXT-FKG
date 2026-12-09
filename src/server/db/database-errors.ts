import "server-only";
import { z } from "zod";

const databaseErrorEnvelopeSchema = z
  .object({
    code: z.string().optional(),
    message: z.string().optional(),
    cause: z.unknown().optional(),
  })
  .passthrough();

export const readOnlyTransactionOptions = {
  isolationLevel: "repeatable read",
  accessMode: "read only",
} as const;

const connectionErrorCodes = new Set([
  "CONNECT_TIMEOUT",
  "CONNECTION_CLOSED",
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "CONNECTION_ENDED",
  "57P01",
  "57P02",
  "57P03",
]);

export function isDatabaseUnavailable(cause: unknown, depth = 0): boolean {
  if (depth > 4 || !cause) return false;

  const parsed = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!parsed.success) return false;

  const { code, message, cause: nested } = parsed.data;

  if (code && (connectionErrorCodes.has(code) || code.startsWith("08"))) {
    return true;
  }

  if (message && message.includes("DATABASE_URL")) {
    return true;
  }

  return isDatabaseUnavailable(nested, depth + 1);
}
