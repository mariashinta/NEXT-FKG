import "server-only";
import { z } from "zod";
import { tahunAjaran } from "@/server/db/schema";
import { semesterDtoSchema } from "./schemas";
import { SemesterRepositoryError } from "./semester-repository";
import type { SemesterDto } from "./types";

export type SemesterListRow = {
  total: number;
  id: string | null;
  startYear: number | null;
  endYear: number | null;
  term: "Ganjil" | "Genap" | null;
  active: boolean | null;
  createdAt: Date | string | null;
  updatedAt: Date | string | null;
};

const databaseErrorEnvelopeSchema = z
  .object({
    code: z.string().optional(),
    cause: z.unknown().optional(),
  })
  .passthrough();

function sqlState(cause: unknown): string | null {
  const envelope = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!envelope.success) return null;

  if (envelope.data.code) return envelope.data.code;

  return sqlState(envelope.data.cause);
}

export function semesterDatabaseError(cause: unknown): SemesterRepositoryError {
  if (cause instanceof SemesterRepositoryError) return cause;

  if (sqlState(cause) === "23505") return new SemesterRepositoryError("CONFLICT");

  if (sqlState(cause) === "23503") return new SemesterRepositoryError("MASTER_IN_USE");

  return new SemesterRepositoryError("INTERNAL_ERROR");
}

function isoDate(value: Date | string | null): string {
  if (value instanceof Date) return value.toISOString();

  if (value) {
    const date = new Date(value);

    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }

  throw new SemesterRepositoryError("INTERNAL_ERROR");
}

export function mapSemesterRow(row: Omit<SemesterListRow, "total">): SemesterDto {
  if (
    row.id === null ||
    row.startYear === null ||
    row.endYear === null ||
    row.term === null ||
    row.active === null
  ) {
    throw new SemesterRepositoryError("INTERNAL_ERROR");
  }

  return semesterDtoSchema.parse({
    id: row.id,
    startYear: row.startYear,
    endYear: row.endYear,
    term: row.term,
    active: row.active,
    createdAt: isoDate(row.createdAt),
    updatedAt: isoDate(row.updatedAt),
  });
}

export function mapSemesterRecord(row: typeof tahunAjaran.$inferSelect): SemesterDto {
  return semesterDtoSchema.parse({
    id: row.id,
    startYear: row.tahunMulai,
    endYear: row.tahunSelesai,
    term: row.semester,
    active: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}
