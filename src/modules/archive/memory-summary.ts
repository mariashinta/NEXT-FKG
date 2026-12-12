import type { ClassContext } from "@/modules/classes";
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
import type { MemoryArchiveEntryRecord } from "./memory-upload";
import type {
  ArchiveClassStatus,
  ArchiveCompleteness,
  ArchiveScope,
  ArchiveSummaryRow,
  ArchiveWorkspaceSummary,
  UUID,
} from "./types";

export type MemoryArchiveClassSeed = {
  id: UUID;
  name?: string;
  semester?: ClassContext["semester"];
  program?: ClassContext["program"];
  course?: ClassContext["course"];
  lastChangedAt?: string | null;
};

export type MemoryArchiveClassRecord = {
  classId: UUID;
  className: string;
  semester: ClassContext["semester"];
  program: ClassContext["program"];
  course: ClassContext["course"];
};

const defaultSemester: ClassContext["semester"] = {
  id: "00000000-0000-4000-8000-000000000001",
  startYear: 2026,
  endYear: 2027,
  term: "Ganjil",
  active: true,
};

const defaultProgram: ClassContext["program"] = {
  id: "00000000-0000-4000-8000-000000000002",
  code: "S2-MIKG",
  name: "Magister Ilmu Kedokteran Gigi",
  level: "S2",
};

const defaultCourse: ClassContext["course"] = {
  id: "00000000-0000-4000-8000-000000000003",
  code: "IKG601",
  name: "Metodologi Penelitian",
};

function compareText(left: string, right: string): number {
  if (left < right) return -1;

  if (left > right) return 1;

  return 0;
}

function compareSummaryRows(left: ArchiveSummaryRow, right: ArchiveSummaryRow): number {
  const yearDelta = right.semester.startYear - left.semester.startYear;

  if (yearDelta !== 0) return yearDelta;

  if (left.semester.term !== right.semester.term) {
    return left.semester.term === "Ganjil" ? -1 : 1;
  }

  return compareText(left.className, right.className) || compareText(left.classId, right.classId);
}

function normalizeSemester(semester: ClassContext["semester"]): ClassContext["semester"] {
  return { ...semester, id: semester.id.toLowerCase() };
}

function normalizeProgram(program: ClassContext["program"]): ClassContext["program"] {
  return { ...program, id: program.id.toLowerCase() };
}

function normalizeCourse(course: ClassContext["course"]): ClassContext["course"] {
  return { ...course, id: course.id.toLowerCase() };
}

function latestEntryTimestampForClass(
  entries: MemoryArchiveEntryRecord[],
  classId: UUID,
): string | null {
  let latest: string | null = null;
  let latestMs = Number.NEGATIVE_INFINITY;

  for (const entry of entries) {
    if (entry.classId.toLowerCase() !== classId) continue;

    const timestampMs = Date.parse(entry.createdAt);

    if (Number.isFinite(timestampMs) && timestampMs > latestMs) {
      latestMs = timestampMs;
      latest = entry.createdAt;
    }
  }

  return latest;
}

export type MemoryArchiveClassState = {
  classes: Map<UUID, MemoryArchiveClassRecord>;
  lastChangedByClass: Map<UUID, string>;
};

export function buildMemoryArchiveClassState(
  seeds: MemoryArchiveClassSeed[],
  entries: MemoryArchiveEntryRecord[],
): MemoryArchiveClassState {
  const classes = new Map<UUID, MemoryArchiveClassRecord>();
  const lastChangedByClass = new Map<UUID, string>();

  for (const seed of seeds) {
    const classId = seed.id.toLowerCase();

    classes.set(classId, {
      classId,
      className: seed.name ?? `Kelas ${classId.slice(0, 8)}`,
      semester: normalizeSemester(seed.semester ?? defaultSemester),
      program: normalizeProgram(seed.program ?? defaultProgram),
      course: normalizeCourse(seed.course ?? defaultCourse),
    });

    const initialLastChanged =
      seed.lastChangedAt !== undefined
        ? seed.lastChangedAt
        : latestEntryTimestampForClass(entries, classId);

    if (initialLastChanged !== null) {
      lastChangedByClass.set(classId, initialLastChanged);
    }
  }

  return { classes, lastChangedByClass };
}

function matchesScope(record: MemoryArchiveClassRecord, scope: ArchiveScope): boolean {
  if (scope.semesterId !== undefined && record.semester.id !== scope.semesterId.toLowerCase()) {
    return false;
  }

  if (scope.programId !== undefined && record.program.id !== scope.programId.toLowerCase()) {
    return false;
  }

  return true;
}

function collectKindsByClass(entries: MemoryArchiveEntryRecord[]): Map<UUID, Set<"dhk" | "dhun">> {
  const byClass = new Map<UUID, Set<"dhk" | "dhun">>();

  for (const entry of entries) {
    const classId = entry.classId.toLowerCase();
    let kinds = byClass.get(classId);

    if (!kinds) {
      kinds = new Set<"dhk" | "dhun">();
      byClass.set(classId, kinds);
    }

    kinds.add(entry.kind);
  }

  return byClass;
}

export function listMemoryArchiveSummary(
  classes: ReadonlyMap<UUID, MemoryArchiveClassRecord>,
  entries: MemoryArchiveEntryRecord[],
  lastChangedByClass: ReadonlyMap<UUID, string>,
  scope: ArchiveScope,
): ArchiveSummaryRow[] {
  const kindsByClass = collectKindsByClass(entries);
  const rows: ArchiveSummaryRow[] = [];

  for (const record of classes.values()) {
    if (!matchesScope(record, scope)) continue;

    const kinds = kindsByClass.get(record.classId);
    const dhk = toArchiveStatus(Boolean(kinds?.has("dhk")));
    const dhun = toArchiveStatus(Boolean(kinds?.has("dhun")));

    rows.push(
      archiveSummarySchema.parse({
        classId: record.classId,
        className: record.className,
        semester: record.semester,
        program: record.program,
        course: record.course,
        dhk,
        dhun,
        completedKinds: countCompletedKinds(dhk, dhun),
        lastChangedAt: lastChangedByClass.get(record.classId) ?? null,
      }),
    );
  }

  return rows.sort(compareSummaryRows);
}

export function getMemoryArchiveCompleteness(
  classes: ReadonlyMap<UUID, MemoryArchiveClassRecord>,
  entries: MemoryArchiveEntryRecord[],
  lastChangedByClass: ReadonlyMap<UUID, string>,
  scope: ArchiveScope,
): ArchiveCompleteness {
  const rows = listMemoryArchiveSummary(classes, entries, lastChangedByClass, scope);

  return archiveCompletenessSchema.parse(summarizeArchiveCompleteness(rows));
}

export function getMemoryWorkspaceSummary(
  classes: ReadonlyMap<UUID, MemoryArchiveClassRecord>,
  entries: MemoryArchiveEntryRecord[],
  lastChangedByClass: ReadonlyMap<UUID, string>,
  scope: ArchiveScope,
): ArchiveWorkspaceSummary {
  const rows = listMemoryArchiveSummary(classes, entries, lastChangedByClass, scope);

  return archiveWorkspaceSummarySchema.parse({
    rows,
    completeness: summarizeArchiveCompleteness(rows),
  });
}

export function getMemoryClassStatus(
  classes: ReadonlyMap<UUID, MemoryArchiveClassRecord>,
  entries: MemoryArchiveEntryRecord[],
  classId: UUID,
): ArchiveClassStatus {
  const normalizedClassId = classId.toLowerCase();

  if (!classes.has(normalizedClassId)) {
    throw new ArchiveRepositoryError("NOT_FOUND");
  }

  const kinds = collectKindsByClass(entries).get(normalizedClassId);

  return archiveClassStatusSchema.parse({
    dhk: toArchiveStatus(Boolean(kinds?.has("dhk"))),
    dhun: toArchiveStatus(Boolean(kinds?.has("dhun"))),
  });
}

export function getMemoryClassLastChangedAt(
  classIds: ReadonlySet<UUID>,
  lastChangedByClass: ReadonlyMap<UUID, string>,
  classId: UUID,
): string | null {
  const normalizedClassId = classId.toLowerCase();

  if (!classIds.has(normalizedClassId)) {
    throw new ArchiveRepositoryError("NOT_FOUND");
  }

  return lastChangedByClass.get(normalizedClassId) ?? null;
}
