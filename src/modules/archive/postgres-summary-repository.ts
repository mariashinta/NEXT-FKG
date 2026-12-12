import "server-only";
import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import { arsipDokumen, arsipRingkasanKelas } from "@/server/db/archive-schema";
import type { DatabaseTransaction } from "@/server/db/database";
import { isIdentityRlsContextActive, withIdentityRlsContext } from "@/server/db/identity-context";
import { kelas, mataKuliah, programStudi, tahunAjaran } from "@/server/db/schema";
import { mapArchiveDatabaseError, readOnlyTransactionOptions } from "./postgres-errors";
import { ArchiveRepositoryError } from "./repository";
import {
  archiveClassStatusSchema,
  archiveCompletenessSchema,
  archiveSummarySchema,
  archiveWorkspaceSummarySchema,
} from "./schemas";
import {
  countCompletedKinds,
  summarizeArchiveCompleteness,
  toArchiveStatus,
} from "./summary-status";
import type {
  ArchiveClassStatus,
  ArchiveCompleteness,
  ArchiveKind,
  ArchiveScope,
  ArchiveSummaryRow,
  ArchiveWorkspaceSummary,
  UUID,
} from "./types";

function buildScopeFilter(scope: ArchiveScope): SQL | undefined {
  const conditions: SQL[] = [];

  if (scope.semesterId !== undefined) {
    conditions.push(eq(kelas.tahunAjaranId, scope.semesterId));
  }

  if (scope.programId !== undefined) {
    conditions.push(eq(kelas.programStudiId, scope.programId));
  }

  return conditions.length > 0 ? and(...conditions) : undefined;
}

function hasKindExpression(transaction: DatabaseTransaction, kind: ArchiveKind): SQL<boolean> {
  return sql<boolean>`EXISTS (${transaction
    .select({ one: sql`1` })
    .from(arsipDokumen)
    .where(and(eq(arsipDokumen.kelasId, kelas.id), eq(arsipDokumen.jenisDokumen, kind)))})`;
}

async function queryArchiveSummaryRows(
  transaction: DatabaseTransaction,
  scope: ArchiveScope,
): Promise<ArchiveSummaryRow[]> {
  const rows = await transaction
    .select({
      classId: kelas.id,
      className: kelas.namaKelas,
      semesterId: tahunAjaran.id,
      semesterStartYear: tahunAjaran.tahunMulai,
      semesterEndYear: tahunAjaran.tahunSelesai,
      semesterTerm: tahunAjaran.semester,
      semesterActive: tahunAjaran.isActive,
      programId: programStudi.id,
      programCode: programStudi.kode,
      programName: programStudi.nama,
      programLevel: programStudi.jenjang,
      courseId: mataKuliah.id,
      courseCode: mataKuliah.kode,
      courseName: mataKuliah.nama,
      hasDhk: hasKindExpression(transaction, "dhk"),
      hasDhun: hasKindExpression(transaction, "dhun"),
      lastChangedAt: arsipRingkasanKelas.lastChangedAt,
    })
    .from(kelas)
    .innerJoin(tahunAjaran, eq(tahunAjaran.id, kelas.tahunAjaranId))
    .innerJoin(programStudi, eq(programStudi.id, kelas.programStudiId))
    .innerJoin(mataKuliah, eq(mataKuliah.id, kelas.mataKuliahId))
    .leftJoin(arsipRingkasanKelas, eq(arsipRingkasanKelas.kelasId, kelas.id))
    .where(buildScopeFilter(scope))
    .orderBy(
      desc(tahunAjaran.tahunMulai),
      sql`CASE WHEN ${tahunAjaran.semester} = 'Ganjil' THEN 0 ELSE 1 END ASC`,
      asc(kelas.namaKelas),
      asc(kelas.id),
    );

  return rows.map((row) => {
    const dhk = toArchiveStatus(Boolean(row.hasDhk));
    const dhun = toArchiveStatus(Boolean(row.hasDhun));

    return archiveSummarySchema.parse({
      classId: row.classId,
      className: row.className,
      semester: {
        id: row.semesterId,
        startYear: row.semesterStartYear,
        endYear: row.semesterEndYear,
        term: row.semesterTerm,
        active: row.semesterActive,
      },
      program: {
        id: row.programId,
        code: row.programCode,
        name: row.programName,
        level: row.programLevel,
      },
      course: {
        id: row.courseId,
        code: row.courseCode,
        name: row.courseName,
      },
      dhk,
      dhun,
      completedKinds: countCompletedKinds(dhk, dhun),
      lastChangedAt: row.lastChangedAt ? row.lastChangedAt.toISOString() : null,
    });
  });
}

export async function listArchiveSummaryWithPostgres(
  actorId: UUID,
  scope: ArchiveScope,
): Promise<ArchiveSummaryRow[]> {
  try {
    return await withIdentityRlsContext(
      actorId,
      async (transaction) => queryArchiveSummaryRows(transaction, scope),
      readOnlyTransactionOptions,
    );
  } catch (cause) {
    throw mapArchiveDatabaseError(cause);
  }
}

export async function listArchiveSummaryInTransaction(
  actorId: UUID,
  scope: ArchiveScope,
  transaction: DatabaseTransaction,
): Promise<ArchiveSummaryRow[]> {
  try {
    if (!(await isIdentityRlsContextActive(transaction, actorId))) {
      throw new ArchiveRepositoryError("INTERNAL_ERROR");
    }

    return await queryArchiveSummaryRows(transaction, scope);
  } catch (cause) {
    throw mapArchiveDatabaseError(cause);
  }
}

export async function getClassStatusWithPostgres(
  actorId: UUID,
  classId: UUID,
): Promise<ArchiveClassStatus> {
  try {
    return await withIdentityRlsContext(
      actorId,
      async (transaction) => {
        const [row] = await transaction
          .select({
            hasDhk: hasKindExpression(transaction, "dhk"),
            hasDhun: hasKindExpression(transaction, "dhun"),
          })
          .from(kelas)
          .where(eq(kelas.id, classId));

        if (!row) {
          throw new ArchiveRepositoryError("NOT_FOUND");
        }

        return archiveClassStatusSchema.parse({
          dhk: toArchiveStatus(Boolean(row.hasDhk)),
          dhun: toArchiveStatus(Boolean(row.hasDhun)),
        });
      },
      readOnlyTransactionOptions,
    );
  } catch (cause) {
    throw mapArchiveDatabaseError(cause);
  }
}

export async function getWorkspaceSummaryWithPostgres(
  actorId: UUID,
  scope: ArchiveScope,
): Promise<ArchiveWorkspaceSummary> {
  try {
    return await withIdentityRlsContext(
      actorId,
      async (transaction) => {
        const rows = await queryArchiveSummaryRows(transaction, scope);

        return archiveWorkspaceSummarySchema.parse({
          rows,
          completeness: summarizeArchiveCompleteness(rows),
        });
      },
      readOnlyTransactionOptions,
    );
  } catch (cause) {
    throw mapArchiveDatabaseError(cause);
  }
}

async function readArchiveCompleteness(
  transaction: DatabaseTransaction,
  scope: ArchiveScope,
): Promise<ArchiveCompleteness> {
  const classStatus = transaction.$with("class_status").as(
    transaction
      .select({
        hasDhk: hasKindExpression(transaction, "dhk").as("has_dhk"),
        hasDhun: hasKindExpression(transaction, "dhun").as("has_dhun"),
      })
      .from(kelas)
      .where(buildScopeFilter(scope)),
  );

  const [row] = await transaction
    .with(classStatus)
    .select({
      classCount: sql<number>`count(*)::int`,
      dhkUploaded: sql<number>`count(*) FILTER (WHERE ${classStatus.hasDhk})::int`,
      dhunUploaded: sql<number>`count(*) FILTER (WHERE ${classStatus.hasDhun})::int`,
      completeClassCount: sql<number>`count(*) FILTER (WHERE ${classStatus.hasDhk} AND ${classStatus.hasDhun})::int`,
    })
    .from(classStatus);

  if (!row) {
    throw new ArchiveRepositoryError("INTERNAL_ERROR");
  }

  return archiveCompletenessSchema.parse(row);
}

export async function getArchiveCompletenessWithPostgres(
  actorId: UUID,
  scope: ArchiveScope,
): Promise<ArchiveCompleteness> {
  try {
    return await withIdentityRlsContext(
      actorId,
      (transaction) => readArchiveCompleteness(transaction, scope),
      readOnlyTransactionOptions,
    );
  } catch (cause) {
    throw mapArchiveDatabaseError(cause);
  }
}

export async function getArchiveCompletenessInTransaction(
  actorId: UUID,
  scope: ArchiveScope,
  transaction: DatabaseTransaction,
): Promise<ArchiveCompleteness> {
  try {
    if (!(await isIdentityRlsContextActive(transaction, actorId))) {
      throw new ArchiveRepositoryError("INTERNAL_ERROR");
    }

    return await readArchiveCompleteness(transaction, scope);
  } catch (cause) {
    throw mapArchiveDatabaseError(cause);
  }
}

export async function getClassLastChangedAtWithPostgres(
  actorId: UUID,
  classId: UUID,
): Promise<string | null> {
  try {
    return await withIdentityRlsContext(
      actorId,
      async (transaction) => {
        const [classRow] = await transaction
          .select({ id: kelas.id })
          .from(kelas)
          .where(eq(kelas.id, classId));

        if (!classRow) {
          throw new ArchiveRepositoryError("NOT_FOUND");
        }

        const [summaryRow] = await transaction
          .select({ lastChangedAt: arsipRingkasanKelas.lastChangedAt })
          .from(arsipRingkasanKelas)
          .where(eq(arsipRingkasanKelas.kelasId, classId));

        return summaryRow ? summaryRow.lastChangedAt.toISOString() : null;
      },
      readOnlyTransactionOptions,
    );
  } catch (cause) {
    throw mapArchiveDatabaseError(cause);
  }
}
