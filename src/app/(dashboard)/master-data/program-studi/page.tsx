import { redirect } from "next/navigation";
import { z } from "zod";
import { PROGRAM_LIST_PAGE_SIZE, programFiltersSchema } from "@/modules/master-data";
import type { ProgramDto } from "@/modules/master-data";
import type { Administrator } from "@/modules/identity";
import { programDataService } from "@/server/master-data";
import { requireAdministrator } from "@/server/identity";
import { ProgramStudiRoute } from "./program-studi-route";
import { programListPageHref } from "./program-studi-list-utils";

const queryValueSchema = z.union([z.string(), z.array(z.string())]).optional();
const defaultFilters = programFiltersSchema.parse({});

const programSearchParamsSchema = z
  .object({
    page: queryValueSchema.transform((value) => {
      const pageValue = Array.isArray(value) ? value.at(-1) : value;

      return pageValue === undefined ? 1 : Number(pageValue);
    }),
    search: queryValueSchema.transform((value) => (Array.isArray(value) ? value.at(-1) : value)),
    level: queryValueSchema.transform((value) => {
      const selectedLevel = Array.isArray(value) ? value.at(-1) : value;

      return selectedLevel === "" ? undefined : selectedLevel;
    }),
  })
  .strip();

type ProgramFilters = z.infer<typeof programFiltersSchema>;

type ParsedProgramFilters = {
  filters: ProgramFilters;
  error: string | null;
};

type ProgramStudiPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type ProgramStudiPageData = {
  filters: ProgramFilters;
  programs: ProgramDto[];
  total: number;
  error: string | null;
};

function filtersFromSearchParams(
  searchParams: Record<string, string | string[] | undefined>,
): ParsedProgramFilters {
  const query = programSearchParamsSchema.parse(searchParams);
  const result = programFiltersSchema.safeParse({ ...query, limit: PROGRAM_LIST_PAGE_SIZE });

  if (result.success) return { filters: result.data, error: null };

  return {
    filters: defaultFilters,
    error: "Filter daftar program studi tidak valid. Periksa kembali pencarian.",
  };
}

async function loadProgramPage(
  administrator: Administrator,
  searchParams: Record<string, string | string[] | undefined>,
): Promise<ProgramStudiPageData> {
  const { filters, error } = filtersFromSearchParams(searchParams);

  if (error) return { filters, programs: [], total: 0, error };

  const result = await programDataService.list(administrator, filters);

  if (!result.ok) return { filters, programs: [], total: 0, error: result.error.message };

  const lastPage = Math.max(1, Math.ceil(result.data.total / result.data.limit));

  if (result.data.total > 0 && filters.page > lastPage) {
    redirect(programListPageHref(lastPage, filters.search ?? "", filters.level ?? ""));
  }

  return { filters, programs: result.data.items, total: result.data.total, error: null };
}

export default async function ProgramStudiPage({
  searchParams,
}: ProgramStudiPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) redirect("/login");

  const page = await loadProgramPage(identity.data, await searchParams);

  return (
    <ProgramStudiRoute
      key={`${page.filters.page}:${page.filters.search ?? ""}:${page.filters.level ?? ""}`}
      initialLevel={page.filters.level ?? ""}
      initialPage={page.filters.page}
      initialPrograms={page.programs}
      initialSearch={page.filters.search ?? ""}
      loadError={page.error}
      pageSize={page.filters.limit}
      totalPrograms={page.total}
    />
  );
}
