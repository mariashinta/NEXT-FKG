import "server-only";
import { inArray, sql } from "drizzle-orm";
import type { DatabaseTransaction } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { dosen } from "@/server/db/schema";
import type { ImportIssue, UUID } from "./types";
import type {
  LecturerImportCandidate,
  LecturerImportRepository,
  LecturerImportStorageResult,
} from "./lecturer-import-repository";

const importBatchSize = 500;

function duplicateIssue(row: number, message: string): ImportIssue {
  return { row, field: "nip", message };
}

function keepFirstNip(rows: LecturerImportCandidate[]) {
  const seen = new Set<string>();
  const unique: LecturerImportCandidate[] = [];
  const issues: ImportIssue[] = [];

  for (const row of rows) {
    if (seen.has(row.nip)) {
      issues.push(duplicateIssue(row.row, "NIP berulang dalam berkas impor."));
      continue;
    }

    seen.add(row.nip);
    unique.push(row);
  }

  return { rows: unique, issues };
}

async function excludeExistingNips(
  transaction: DatabaseTransaction,
  rows: LecturerImportCandidate[],
) {
  if (rows.length === 0) return { rows: [], issues: [] };

  const existing = await transaction
    .select({ nip: dosen.nip })
    .from(dosen)
    .where(
      inArray(
        dosen.nip,
        rows.map((row) => row.nip),
      ),
    );

  const existingNips = new Set(existing.map((lecturer) => lecturer.nip));
  const available: LecturerImportCandidate[] = [];
  const issues: ImportIssue[] = [];

  for (const row of rows) {
    if (existingNips.has(row.nip)) {
      issues.push(duplicateIssue(row.row, "NIP sudah terdaftar."));
    } else {
      available.push(row);
    }
  }

  return { rows: available, issues };
}

async function insertRows(
  transaction: DatabaseTransaction,
  rows: LecturerImportCandidate[],
): Promise<Set<string>> {
  const insertedNips = new Set<string>();

  for (let offset = 0; offset < rows.length; offset += importBatchSize) {
    const batch = rows.slice(offset, offset + importBatchSize);

    const inserted = await transaction
      .insert(dosen)
      .values(
        batch.map((row) => ({
          nip: row.nip,
          nama: row.name,
          departemen: row.department,
          isActive: true,
        })),
      )
      .onConflictDoNothing({ target: dosen.nip })
      .returning({ nip: dosen.nip });

    for (const lecturer of inserted) insertedNips.add(lecturer.nip);
  }

  return insertedNips;
}

function concurrentDuplicateIssues(
  rows: LecturerImportCandidate[],
  insertedNips: Set<string>,
): ImportIssue[] {
  return rows.flatMap((row) =>
    insertedNips.has(row.nip) ? [] : [duplicateIssue(row.row, "NIP sudah terdaftar.")],
  );
}

function lecturerImportReport(
  inserted: number,
  issues: ImportIssue[],
): LecturerImportStorageResult {
  return {
    inserted,
    issues: issues.sort((first, second) => first.row - second.row),
  };
}

export class PostgresLecturerImportRepository implements LecturerImportRepository {
  async importLecturers(actorId: UUID, rows: LecturerImportCandidate[]) {
    return withIdentityRlsContext(actorId, async (transaction) => {
      await transaction.execute(sql`SELECT pg_advisory_xact_lock(740109)`);

      const firstNips = keepFirstNip(rows);
      const available = await excludeExistingNips(transaction, firstNips.rows);
      const inserted = await insertRows(transaction, available.rows);

      const issues = [
        ...firstNips.issues,
        ...available.issues,
        ...concurrentDuplicateIssues(available.rows, inserted),
      ];

      return lecturerImportReport(inserted.size, issues);
    });
  }

  async previewLecturers(actorId: UUID, rows: LecturerImportCandidate[]) {
    return withIdentityRlsContext(actorId, async (transaction) => {
      const firstNips = keepFirstNip(rows);
      const available = await excludeExistingNips(transaction, firstNips.rows);
      const byRow = (first: ImportIssue, second: ImportIssue): number => first.row - second.row;

      return {
        duplicates: [...firstNips.issues, ...available.issues].sort(byRow),
        failures: [],
      };
    });
  }
}
