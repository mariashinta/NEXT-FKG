import { z } from "zod";
import { mataKuliah } from "@/server/db/schema";
import { courseDtoSchema } from "./schemas";
import { CourseRepositoryError } from "./course-repository";
import type { CourseDto } from "./types";

export type CourseListRow = {
  total: number;
  id: string | null;
  code: string | null;
  name: string | null;
  programId: string | null;
  createdAt: Date | string | null;
  updatedAt: Date | string | null;
};

const databaseErrorEnvelopeSchema = z
  .object({ code: z.string().optional(), cause: z.unknown().optional() })
  .passthrough();

function sqlState(cause: unknown): string | null {
  const envelope = databaseErrorEnvelopeSchema.safeParse(cause);

  if (!envelope.success) return null;

  if (envelope.data.code) return envelope.data.code;

  return sqlState(envelope.data.cause);
}

export function courseDatabaseError(
  cause: unknown,
  foreignKeyCode: "MASTER_IN_USE" | "VALIDATION_ERROR",
): CourseRepositoryError {
  if (cause instanceof CourseRepositoryError) return cause;

  if (sqlState(cause) === "23505") return new CourseRepositoryError("CONFLICT");

  if (sqlState(cause) === "23503") return new CourseRepositoryError(foreignKeyCode);

  return new CourseRepositoryError("INTERNAL_ERROR");
}

function isoDate(value: Date | string | null): string {
  if (value instanceof Date) return value.toISOString();

  if (value) {
    const date = new Date(value);

    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }

  throw new CourseRepositoryError("INTERNAL_ERROR");
}

export function mapCourseRow(row: CourseListRow): CourseDto {
  if (row.id === null || row.code === null || row.name === null || row.programId === null) {
    throw new CourseRepositoryError("INTERNAL_ERROR");
  }

  return courseDtoSchema.parse({
    id: row.id,
    code: row.code,
    name: row.name,
    programId: row.programId,
    createdAt: isoDate(row.createdAt),
    updatedAt: isoDate(row.updatedAt),
  });
}

export function mapCourseRecord(row: typeof mataKuliah.$inferSelect): CourseDto {
  return courseDtoSchema.parse({
    id: row.id,
    code: row.kode,
    name: row.nama,
    programId: row.programStudiId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}
