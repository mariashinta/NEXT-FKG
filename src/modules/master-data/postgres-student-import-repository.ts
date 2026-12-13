import "server-only";
import { inArray } from "drizzle-orm";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import type { DatabaseTransaction } from "@/server/db/database";
import { mahasiswa, programStudi } from "@/server/db/schema";
import type { ImportIssue } from "./types";
import type {
  StudentImportCandidate,
  StudentImportRepository,
  StudentImportStorageResult,
} from "./student-import-repository";
import type { UUID } from "./types";

type ResolvedStudentImportRow = StudentImportCandidate & { programId: UUID };

type ResolvedStudentImportRows = { rows: ResolvedStudentImportRow[]; issues: ImportIssue[] };

const importBatchSize = 500;

function duplicateIssue(row: number, message: string): ImportIssue {
  return { row, field: "nim", message };
}

async function resolvePrograms(
  transaction: DatabaseTransaction,
  rows: StudentImportCandidate[],
): Promise<ResolvedStudentImportRows> {
  const codes = [...new Set(rows.map((row) => row.programCode))];

  const programs = await transaction
    .select({ id: programStudi.id, code: programStudi.kode })
    .from(programStudi)
    .where(inArray(programStudi.kode, codes));

  const programIds = new Map(programs.map((program) => [program.code, program.id]));
  const resolved: ResolvedStudentImportRow[] = [];
  const issues: ImportIssue[] = [];

  for (const row of rows) {
    const programId = programIds.get(row.programCode);

    if (!programId) {
      issues.push({
        row: row.row,
        field: "kode_prodi",
        message: "Program studi tidak ditemukan.",
      });
      continue;
    }

    resolved.push({ ...row, programId });
  }

  return { rows: resolved, issues };
}

function keepFirstNim(rows: ResolvedStudentImportRow[]): ResolvedStudentImportRows {
  const seen = new Set<string>();
  const unique: ResolvedStudentImportRow[] = [];
  const issues: ImportIssue[] = [];

  for (const row of rows) {
    if (seen.has(row.nim)) {
      issues.push(duplicateIssue(row.row, "NIM berulang dalam berkas impor."));
      continue;
    }

    seen.add(row.nim);
    unique.push(row);
  }

  return { rows: unique, issues };
}

async function excludeExistingNims(
  transaction: DatabaseTransaction,
  rows: ResolvedStudentImportRow[],
): Promise<ResolvedStudentImportRows> {
  if (rows.length === 0) return { rows: [], issues: [] };

  const existing = await transaction
    .select({ nim: mahasiswa.nim })
    .from(mahasiswa)
    .where(
      inArray(
        mahasiswa.nim,
        rows.map((row) => row.nim),
      ),
    );

  const existingNims = new Set(existing.map((student) => student.nim));
  const newRows: ResolvedStudentImportRow[] = [];
  const issues: ImportIssue[] = [];

  for (const row of rows) {
    if (existingNims.has(row.nim)) {
      issues.push(duplicateIssue(row.row, "NIM sudah terdaftar."));
    } else {
      newRows.push(row);
    }
  }

  return { rows: newRows, issues };
}

async function insertRows(
  transaction: DatabaseTransaction,
  rows: ResolvedStudentImportRow[],
): Promise<Set<string>> {
  const insertedNims = new Set<string>();

  for (let offset = 0; offset < rows.length; offset += importBatchSize) {
    const batch = rows.slice(offset, offset + importBatchSize);

    const inserted = await transaction
      .insert(mahasiswa)
      .values(
        batch.map((row) => ({
          nim: row.nim,
          nama: row.name,
          angkatan: row.cohortYear,
          programStudiId: row.programId,
          status: row.status,
          email: row.email,
          noTelepon: row.phone,
        })),
      )
      .onConflictDoNothing({ target: mahasiswa.nim })
      .returning({ nim: mahasiswa.nim });

    for (const student of inserted) insertedNims.add(student.nim);
  }

  return insertedNims;
}

function reportConcurrentDuplicates(
  rows: ResolvedStudentImportRow[],
  insertedNims: Set<string>,
): ImportIssue[] {
  return rows.flatMap((row) =>
    insertedNims.has(row.nim) ? [] : [duplicateIssue(row.row, "NIM sudah terdaftar.")],
  );
}

function studentImportReport(inserted: number, issues: ImportIssue[]): StudentImportStorageResult {
  return {
    inserted,
    issues: issues.sort((first, second) => first.row - second.row),
  };
}

export class PostgresStudentImportRepository implements StudentImportRepository {
  async importStudents(actorId: UUID, rows: StudentImportCandidate[]) {
    return withIdentityRlsContext(actorId, async (transaction) => {
      const programs = await resolvePrograms(transaction, rows);
      const firstNims = keepFirstNim(programs.rows);
      const available = await excludeExistingNims(transaction, firstNims.rows);
      const inserted = await insertRows(transaction, available.rows);

      const issues = [
        ...programs.issues,
        ...firstNims.issues,
        ...available.issues,
        ...reportConcurrentDuplicates(available.rows, inserted),
      ];

      return studentImportReport(inserted.size, issues);
    });
  }

  async previewStudents(actorId: UUID, rows: StudentImportCandidate[]) {
    return withIdentityRlsContext(actorId, async (transaction) => {
      const programs = await resolvePrograms(transaction, rows);
      const firstNims = keepFirstNim(programs.rows);
      const available = await excludeExistingNims(transaction, firstNims.rows);
      const byRow = (first: ImportIssue, second: ImportIssue): number => first.row - second.row;

      return {
        duplicates: [...firstNims.issues, ...available.issues].sort(byRow),
        failures: [...programs.issues].sort(byRow),
      };
    });
  }
}
