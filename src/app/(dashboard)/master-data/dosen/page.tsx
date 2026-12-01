import { redirect } from "next/navigation";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import type { Administrator } from "@/modules/identity";
import { lecturerFiltersSchema } from "@/modules/master-data";
import { requireAdministrator } from "@/server/identity";
import { lecturerDataService } from "@/server/master-data";
import {
  createLecturerAction,
  removeLecturerAction,
  updateLecturerAction,
} from "@/app/actions/dosen";
import { LecturerScreen } from "./lecturer-screen";

const pageLimit = 10;

type DosenPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function lastQueryValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value.at(-1) : value;
}

function parseFilters(query: Record<string, string | string[] | undefined>) {
  const requestedPage = Number(lastQueryValue(query.page) ?? 1);

  const parsedFilters = lecturerFiltersSchema.safeParse({
    page: Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1,
    limit: pageLimit,
    search: lastQueryValue(query.search),
    department: lastQueryValue(query.department) || undefined,
  });

  return parsedFilters.success
    ? parsedFilters.data
    : lecturerFiltersSchema.parse({ page: 1, limit: pageLimit });
}

function redirectToValidPage(
  filters: ReturnType<typeof lecturerFiltersSchema.parse>,
  total: number,
): void {
  const lastPage = Math.max(1, Math.ceil(total / pageLimit));

  if (filters.page <= lastPage) return;

  const nextQuery = new URLSearchParams();

  if (filters.search) nextQuery.set("search", filters.search);

  if (filters.department) nextQuery.set("department", filters.department);

  if (lastPage > 1) nextQuery.set("page", String(lastPage));

  const queryString = nextQuery.toString();
  redirect("/master-data/dosen" + (queryString ? "?" + queryString : ""));
}

async function loadLecturerPageData(
  administrator: Administrator,
  filters: ReturnType<typeof lecturerFiltersSchema.parse>,
) {
  return Promise.all([
    lecturerDataService.list(administrator, filters),
    lecturerDataService.list(administrator, { page: 1, limit: 100 }),
    lecturerDataService.eligibleLecturers(administrator, { page: 1, limit: 1 }),
  ]);
}

function toScreenData(
  filters: ReturnType<typeof lecturerFiltersSchema.parse>,
  results: Awaited<ReturnType<typeof loadLecturerPageData>>,
) {
  const [lecturerResult, allResult, eligibleResult] = results;

  const initialError = !lecturerResult.ok
    ? lecturerResult.error.message
    : !allResult.ok
      ? allResult.error.message
      : !eligibleResult.ok
        ? eligibleResult.error.message
        : undefined;

  const departments = allResult.ok
    ? [...new Set(allResult.data.items.map((lecturer) => lecturer.department))].sort()
    : [];

  return {
    departments,
    initialError,
    initialLecturers: lecturerResult.ok ? lecturerResult.data.items : [],
    initialPage: lecturerResult.ok
      ? {
          page: lecturerResult.data.page,
          limit: lecturerResult.data.limit,
          total: lecturerResult.data.total,
        }
      : { page: filters.page, limit: pageLimit, total: 0 },
    initialSummary: {
      total: allResult.ok ? allResult.data.total : 0,
      active: eligibleResult.ok ? eligibleResult.data.total : 0,
    },
  };
}

export default async function DosenPage({
  searchParams,
}: DosenPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) redirect("/login");

  const query = await searchParams;
  const filters = parseFilters(query);
  const results = await loadLecturerPageData(identity.data, filters);
  const [lecturerResult] = results;

  if (lecturerResult.ok) redirectToValidPage(filters, lecturerResult.data.total);

  const screenData = toScreenData(filters, results);

  return (
    <NuqsAdapter>
      <LecturerScreen
        actions={{
          create: createLecturerAction,
          remove: removeLecturerAction,
          update: updateLecturerAction,
        }}
        {...screenData}
      />
    </NuqsAdapter>
  );
}
