import { z } from "zod";
import type {
  ArchiveCompleteness,
  ArchiveScope,
  ArchiveSummaryRow,
  ArchiveSummaryService,
} from "@/modules/archive";
import type { Administrator } from "@/modules/identity";
import type { ProgramDto, SemesterDto } from "@/modules/master-data";
import type { Result } from "@/modules/shared";

const emptyCompleteness: ArchiveCompleteness = {
  classCount: 0,
  dhkUploaded: 0,
  dhunUploaded: 0,
  completeClassCount: 0,
};

const searchParamSchema = z
  .union([z.string(), z.array(z.string()).transform((values) => values.join(","))])
  .transform((value) => (value.length > 0 ? value : undefined))
  .optional();

const archivePageSearchParamsSchema = z.object({
  semesterId: searchParamSchema,
  programId: searchParamSchema,
});

export type ArchiveSummaryPageData = {
  rows: ArchiveSummaryRow[];
  completeness: ArchiveCompleteness;
  filters: ArchiveScope;
  semesters: SemesterDto[];
  programs: ProgramDto[];
  loadError: string | null;
  optionsError: string | null;
};

export type ArchiveSummaryLoaderDependencies = {
  summaryService: Pick<ArchiveSummaryService, "listArchiveSummary" | "getCompleteness">;
  listSemesters: (actor: Administrator) => Promise<Result<SemesterDto[]>>;
  listPrograms: (actor: Administrator) => Promise<Result<ProgramDto[]>>;
};

export type ArchiveSearchParamsInput = z.input<typeof archivePageSearchParamsSchema>;

function readArchiveSummaryFilters(rawSearchParams: ArchiveSearchParamsInput): ArchiveScope {
  const parsed = archivePageSearchParamsSchema.parse(rawSearchParams);
  const filters: ArchiveScope = {};

  if (parsed.semesterId) filters.semesterId = parsed.semesterId;

  if (parsed.programId) filters.programId = parsed.programId;

  return filters;
}

function firstErrorMessage<T>(...results: Result<T>[]): string | null {
  for (const result of results) {
    if (!result.ok) return result.error.message;
  }

  return null;
}

function combineOptionsError(
  semestersResult: Result<SemesterDto[]>,
  programsResult: Result<ProgramDto[]>,
): string | null {
  if (!semestersResult.ok) return semestersResult.error.message;

  if (!programsResult.ok) return programsResult.error.message;

  return null;
}

/** Load scoped archive summary rows, completeness stats, and filter dropdown options. */
export async function loadArchiveSummaryPageData(
  actor: Administrator,
  rawSearchParams: ArchiveSearchParamsInput,
  dependencies: ArchiveSummaryLoaderDependencies,
): Promise<ArchiveSummaryPageData> {
  const filters = readArchiveSummaryFilters(rawSearchParams);

  const [summaryResult, completenessResult, semestersResult, programsResult] = await Promise.all([
    dependencies.summaryService.listArchiveSummary(actor, filters),
    dependencies.summaryService.getCompleteness(actor, filters),
    dependencies.listSemesters(actor),
    dependencies.listPrograms(actor),
  ]);

  return {
    rows: summaryResult.ok ? summaryResult.data : [],
    completeness: completenessResult.ok ? completenessResult.data : emptyCompleteness,
    filters,
    semesters: semestersResult.ok ? semestersResult.data : [],
    programs: programsResult.ok ? programsResult.data : [],
    loadError: firstErrorMessage<ArchiveSummaryRow[] | ArchiveCompleteness>(
      summaryResult,
      completenessResult,
    ),
    optionsError: combineOptionsError(semestersResult, programsResult),
  };
}
