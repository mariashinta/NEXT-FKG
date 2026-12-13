import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { z } from "zod";
import { buildImportReport } from "./import-report";
import { buildImportPreview } from "./import-preview";
import { lecturerInputSchema } from "./schemas";
import type {
  LecturerImportCandidate,
  LecturerImportRepository,
} from "./lecturer-import-repository";
import type { ImportIssue, ImportPreview, ImportReport, ParsedLecturerImportRow } from "./types";

const lecturerImportRowSchema = z
  .object({
    nip: lecturerInputSchema.shape.nip,
    name: lecturerInputSchema.shape.name,
    department: lecturerInputSchema.shape.department,
  })
  .strict();

export type LecturerImportService = {
  importRows(actor: Administrator, rows: ParsedLecturerImportRow[]): Promise<Result<ImportReport>>;
  previewRows(
    actor: Administrator,
    rows: ParsedLecturerImportRow[],
  ): Promise<Result<ImportPreview>>;
};

function importFieldName(field: string): string {
  switch (field) {
    case "name":
      return "nama";
    case "department":
      return "departemen";
    default:
      return field;
  }
}

function validationIssues(row: number, error: z.ZodError): ImportIssue[] {
  return error.issues.map((issue) => {
    const field = String(issue.path[0] ?? "row");

    return { row, field: importFieldName(field), message: issue.message };
  });
}

function validateRows(rows: ParsedLecturerImportRow[]) {
  const candidates: LecturerImportCandidate[] = [];
  const issues: ImportIssue[] = [];

  for (const row of rows) {
    const { row: sourceRow, ...values } = row;
    const parsed = lecturerImportRowSchema.safeParse(values);

    if (!parsed.success) {
      issues.push(...validationIssues(sourceRow, parsed.error));
      continue;
    }

    candidates.push({ row: sourceRow, ...parsed.data });
  }

  return { candidates, issues };
}

export function createLecturerImportService(
  repository: LecturerImportRepository,
): LecturerImportService {
  return {
    async importRows(actor, rows) {
      const { candidates, issues } = validateRows(rows);

      try {
        const stored = candidates.length
          ? await repository.importLecturers(actor.id, candidates)
          : { inserted: 0, issues: [] };

        return success(buildImportReport(stored.inserted, issues, stored.issues));
      } catch {
        return failure("INTERNAL_ERROR", "Impor dosen gagal. Tidak ada baris yang disimpan.");
      }
    },

    async previewRows(actor, rows) {
      const { candidates, issues } = validateRows(rows);

      try {
        const previewed = candidates.length
          ? await repository.previewLecturers(actor.id, candidates)
          : { duplicates: [], failures: [] };

        const sourceRows = rows.map((row) => ({
          row: row.row,
          identifier: row.nip,
          name: row.name,
          department: row.department,
        }));

        return success(
          buildImportPreview(sourceRows, issues, previewed.duplicates, previewed.failures),
        );
      } catch {
        return failure("INTERNAL_ERROR", "Pratinjau impor dosen gagal. Coba lagi.");
      }
    },
  };
}
