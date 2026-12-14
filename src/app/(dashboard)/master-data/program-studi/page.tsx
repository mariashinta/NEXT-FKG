import { redirect } from "next/navigation";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { programFiltersSchema } from "@/modules/master-data";
import type { ProgramFilters } from "@/modules/master-data";
import { requireAdministrator } from "@/server/identity";
import { programDataService } from "@/server/master-data";
import { PROGRAM_PAGE_SIZE, programListHref } from "./program-studi-list-utils";
import { ProgramStudiRoute } from "./program-studi-route";

const invalidFilterMessage = "Filter daftar program studi tidak valid. Periksa kembali pencarian.";

type ProgramStudiPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstQueryValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseProgramFilters(query: Record<string, string | string[] | undefined>) {
  const requestedPage = firstQueryValue(query.page);

  return programFiltersSchema.safeParse({
    page: requestedPage === undefined ? 1 : Number(requestedPage),
    limit: PROGRAM_PAGE_SIZE,
    search: firstQueryValue(query.search) || undefined,
    level: firstQueryValue(query.level) || undefined,
  });
}

function toScreenData(
  result: Awaited<ReturnType<typeof programDataService.list>>,
  filters: ProgramFilters,
  filterError: string | undefined,
) {
  return {
    initialLevel: filters.level ?? "",
    initialPage: result.ok
      ? { limit: result.data.limit, page: result.data.page, total: result.data.total }
      : { limit: filters.limit, page: filters.page, total: 0 },
    initialPrograms: result.ok ? result.data.items : [],
    initialSearch: filters.search ?? "",
    loadError: filterError ?? (result.ok ? undefined : result.error.message),
  };
}

export default async function ProgramStudiPage({
  searchParams,
}: ProgramStudiPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const parsedFilters = parseProgramFilters(await searchParams);

  const filters = parsedFilters.success
    ? parsedFilters.data
    : programFiltersSchema.parse({ limit: PROGRAM_PAGE_SIZE });

  const result = await programDataService.list(identity.data, filters);

  if (result.ok) {
    const lastPage = Math.max(1, Math.ceil(result.data.total / result.data.limit));

    if (filters.page > lastPage) {
      redirect(programListHref(filters.search ?? "", filters.level ?? "", lastPage));
    }
  }

  const filterError = parsedFilters.success ? undefined : invalidFilterMessage;

  return (
    <NuqsAdapter>
      <ProgramStudiRoute {...toScreenData(result, filters, filterError)} />
    </NuqsAdapter>
  );
}
