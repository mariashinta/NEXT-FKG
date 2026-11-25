import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { z } from "zod";
import { programInputSchema, studentInputSchema, studentStatusSchema } from "./schemas";
import type { ImportReport, ParsedStudentImportRow } from "./types";
import type { StudentImportCandidate, StudentImportRepository } from "./student-import-repository";

const optionalTextSchema = z
  .string()
  .trim()
  .transform((value) => value || null);

const studentImportRowSchema = z
  .object({
    nim: studentInputSchema.shape.nim,
    name: studentInputSchema.shape.name,
    programCode: programInputSchema.shape.code,
    cohortYear: z
      .string()
      .trim()
      .regex(/^\d{4}$/, "Angkatan harus berupa tahun 4 digit.")
      .transform(Number)
      .pipe(studentInputSchema.shape.cohortYear),
    status: z
      .string()
      .trim()
      .transform((value) => value || "aktif")
      .pipe(studentStatusSchema),
    email: optionalTextSchema.pipe(studentInputSchema.shape.email.unwrap()),
    phone: optionalTextSchema.pipe(studentInputSchema.shape.phone.unwrap()),
  })
  .strict();

export type StudentImportService = {
  importRows(actor: Administrator, rows: ParsedStudentImportRow[]): Promise<Result<ImportReport>>;
};

function importIssues(row: number, error: z.ZodError) {
  return error.issues.map((issue) => {
    const field = String(issue.path[0] ?? "row");

    return {
      row,
      field: importFieldName(field),
      message: issue.message,
    };
  });
}

function importFieldName(field: string): string {
  switch (field) {
    case "name":
      return "nama";
    case "programCode":
      return "kode_prodi";
    case "cohortYear":
      return "angkatan";
    case "phone":
      return "no_telepon";
    default:
      return field;
  }
}

function failedRowCount(issues: ImportReport["issues"]): number {
  return new Set(issues.map((issue) => issue.row)).size;
}

export function createStudentImportService(
  repository: StudentImportRepository,
): StudentImportService {
  return {
    async importRows(actor, rows) {
      const candidates: StudentImportCandidate[] = [];
      const issues: ImportReport["issues"] = [];

      for (const row of rows) {
        const { row: sourceRow, ...values } = row;
        const parsed = studentImportRowSchema.safeParse(values);

        if (!parsed.success) {
          issues.push(...importIssues(sourceRow, parsed.error));
          continue;
        }

        candidates.push({ row: sourceRow, ...parsed.data });
      }

      try {
        const stored = candidates.length
          ? await repository.importStudents(actor.id, candidates)
          : { inserted: 0, issues: [] };

        const allIssues = [...issues, ...stored.issues].sort(
          (first, second) => first.row - second.row,
        );

        return success({
          inserted: stored.inserted,
          failed: failedRowCount(allIssues),
          issues: allIssues,
        });
      } catch {
        return failure("INTERNAL_ERROR", "Impor mahasiswa gagal. Tidak ada baris yang disimpan.");
      }
    },
  };
}
