import { z } from "zod";
import {
  archiveViewFiltersSchema,
  filterArchiveSummaryRows,
  summarizeArchiveCompleteness,
  type ArchiveCompleteness,
  type ArchiveScope,
  type ArchiveSummaryFilters,
  type ArchiveSummaryRow,
  type ArchiveSummaryService,
  type ArchiveViewFilters,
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
  search: searchParamSchema,
  status: searchParamSchema,
});

export type ArchiveSummaryPageData = {
  rows: ArchiveSummaryRow[];
  completeness: ArchiveCompleteness;
  filters: ArchiveSummaryFilters;
  semesters: SemesterDto[];
  programs: ProgramDto[];
  loadError: string | null;
  optionsError: string | null;
};

export type ArchiveSummaryLoaderDependencies = {
  summaryService: Pick<ArchiveSummaryService, "getWorkspaceSummary">;
  listSemesters: (actor: Administrator) => Promise<Result<SemesterDto[]>>;
  listPrograms: (actor: Administrator) => Promise<Result<ProgramDto[]>>;
};

export type ArchiveSearchParamsInput = z.input<typeof archivePageSearchParamsSchema>;

type ParsedArchiveFilters = {
  scope: ArchiveScope;
  view: ArchiveViewFilters;
  filters: ArchiveSummaryFilters;
};

function readArchiveSummaryFilters(
  rawSearchParams: ArchiveSearchParamsInput,
): ParsedArchiveFilters {
  const parsed = archivePageSearchParamsSchema.parse(rawSearchParams);
  const scope: ArchiveScope = {};

  if (parsed.semesterId) scope.semesterId = parsed.semesterId;

  if (parsed.programId) scope.programId = parsed.programId;

  const parsedView = archiveViewFiltersSchema.safeParse({
    search: parsed.search,
    status: parsed.status,
  });

  const view: ArchiveViewFilters = parsedView.success ? parsedView.data : {};

  if (view.search === "") delete view.search;

  return { scope, view, filters: { ...scope, ...view } };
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
  const { scope, view, filters } = readArchiveSummaryFilters(rawSearchParams);

  const [snapshotResult, semestersResult, programsResult] = await Promise.all([
    dependencies.summaryService.getWorkspaceSummary(actor, scope),
    dependencies.listSemesters(actor),
    dependencies.listPrograms(actor),
  ]);

  const scopedRows = snapshotResult.ok ? snapshotResult.data.rows : [];
  const rows = filterArchiveSummaryRows(scopedRows, view);

  return {
    rows,
    completeness: snapshotResult.ok ? summarizeArchiveCompleteness(rows) : emptyCompleteness,
    filters,
    semesters: semestersResult.ok ? semestersResult.data : [],
    programs: programsResult.ok ? programsResult.data : [],
    loadError: snapshotResult.ok ? null : snapshotResult.error.message,
    optionsError: combineOptionsError(semestersResult, programsResult),
  };
}
