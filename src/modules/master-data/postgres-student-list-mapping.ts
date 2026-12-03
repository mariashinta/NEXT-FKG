import { studentDtoSchema } from "./schemas";
import { StudentRepositoryError } from "./student-repository";
import type { StudentDto, StudentStatus, UUID } from "./types";

export type StudentListRow = {
  total: number;
  id: UUID | null;
  nim: string | null;
  name: string | null;
  cohortYear: number | null;
  programId: UUID | null;
  status: StudentStatus | null;
  email: string | null;
  phone: string | null;
  createdAt: Date | string | null;
  updatedAt: Date | string | null;
};

function isoDate(value: Date | string | null): string {
  if (value instanceof Date) return value.toISOString();

  if (value) {
    const date = new Date(value);

    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }

  throw new StudentRepositoryError("INTERNAL_ERROR");
}

export function mapListRow(row: Omit<StudentListRow, "total">): StudentDto {
  if (
    row.id === null ||
    row.nim === null ||
    row.name === null ||
    row.cohortYear === null ||
    row.programId === null ||
    row.status === null
  ) {
    throw new StudentRepositoryError("INTERNAL_ERROR");
  }

  return studentDtoSchema.parse({
    id: row.id,
    nim: row.nim,
    name: row.name,
    cohortYear: row.cohortYear,
    programId: row.programId,
    status: row.status,
    email: row.email,
    phone: row.phone,
    createdAt: isoDate(row.createdAt),
    updatedAt: isoDate(row.updatedAt),
  });
}
