import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { z } from "zod";
import { lecturerInputSchema } from "./schemas";
import type {
  LecturerImportCandidate,
  LecturerImportRepository,
} from "./lecturer-import-repository";
import type { ImportReport, ParsedLecturerImportRow } from "./types";

const lecturerImportRowSchema = z
  .object({
    nip: lecturerInputSchema.shape.nip,
    name: lecturerInputSchema.shape.name,
    department: lecturerInputSchema.shape.department,
  })
  .strict();

export type LecturerImportService = {
  importRows(actor: Administrator, rows: ParsedLecturerImportRow[]): Promise<Result<ImportReport>>;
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

function failedRowCount(issues: ImportReport["issues"]): number {
  return new Set(issues.map((issue) => issue.row)).size;
}

function validationIssues(row: number, error: z.ZodError): ImportReport["issues"] {
  return error.issues.map((issue) => {
    const field = String(issue.path[0] ?? "row");

    return { row, field: importFieldName(field), message: issue.message };
  });
}

export function createLecturerImportService(
  repository: LecturerImportRepository,
): LecturerImportService {
  return {
    async importRows(actor, rows) {
      const candidates: LecturerImportCandidate[] = [];
      const issues: ImportReport["issues"] = [];

      for (const row of rows) {
        const { row: sourceRow, ...values } = row;
        const parsed = lecturerImportRowSchema.safeParse(values);

        if (!parsed.success) {
          issues.push(...validationIssues(sourceRow, parsed.error));
          continue;
        }

        candidates.push({ row: sourceRow, ...parsed.data });
      }

      try {
        const stored = candidates.length
          ? await repository.importLecturers(actor.id, candidates)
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
        return failure("INTERNAL_ERROR", "Impor dosen gagal. Tidak ada baris yang disimpan.");
      }
    },
  };
}
