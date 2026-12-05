import { redirect } from "next/navigation";
import { z } from "zod";
import type { ClassContext } from "@/modules/classes";
import type { Administrator } from "@/modules/identity";
import type { ClassCreationOptions, SemesterDto } from "@/modules/master-data";
import type { Page, Result } from "@/modules/shared";
import {
  classCreationOptionsAction,
  createClassAction,
  updateClassInfoAction,
} from "@/app/actions/classes";
import { requireAdministrator } from "@/server/identity";
import { classesDataService } from "@/server/classes";
import { courseDataService, semesterDataService } from "@/server/master-data";
import type { ClassListFilters } from "./class-list-filters";
import { ClassesScreen } from "./classes-screen";
import type { ClassesScreenProps } from "./classes-screen";

const emptyCreationOptions: ClassCreationOptions = { semesters: [], programs: [], courses: [] };

const semesterPageLimit = 100;

const searchParamSchema = z
  .union([z.string(), z.array(z.string()).transform((searchValues) => searchValues.join(","))])
  .transform((searchValue) => (searchValue.length > 0 ? searchValue : undefined))
  .optional();

const classesPageSearchParamsSchema = z.object({
  page: searchParamSchema,
  semesterId: searchParamSchema,
  programId: searchParamSchema,
});

function readPageNumber(searchParam: string | undefined): number {
  const requestedPage = Number(searchParam);

  return Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
}

function readClassListFilters(
  params: z.output<typeof classesPageSearchParamsSchema>,
): ClassListFilters {
  const filters: ClassListFilters = {};

  if (params.semesterId) filters.semesterId = params.semesterId;

  if (params.programId) filters.programId = params.programId;

  return filters;
}

async function listAllSemesters(actor: Administrator): Promise<Result<SemesterDto[]>> {
  const firstPage = await semesterDataService.list(actor, { page: 1, limit: semesterPageLimit });

  if (!firstPage.ok) return firstPage;

  const pageCount = Math.ceil(firstPage.data.total / firstPage.data.limit);

  const otherPages = await Promise.all(
    Array.from({ length: pageCount - 1 }, (_, index) =>
      semesterDataService.list(actor, { page: index + 2, limit: semesterPageLimit }),
    ),
  );

  const semesters = [...firstPage.data.items];

  for (const page of otherPages) {
    if (!page.ok) return page;

    semesters.push(...page.data.items);
  }

  return { ok: true, data: semesters };
}

function redirectToLastClassPage(
  page: number,
  total: number,
  limit: number,
  filters: ClassListFilters,
): void {
  const lastPage = Math.max(1, Math.ceil(total / limit));

  if (page > lastPage) {
    const search = new URLSearchParams({ page: String(lastPage) });

    if (filters.semesterId) search.set("semesterId", filters.semesterId);

    if (filters.programId) search.set("programId", filters.programId);

    redirect(`/kelas?${search.toString()}`);
  }
}

function toClassesScreenProps(
  optionsResult: Result<ClassCreationOptions>,
  classesResult: Result<Page<ClassContext>>,
  semestersResult: Result<SemesterDto[]>,
  filters: ClassListFilters,
): Omit<ClassesScreenProps, "actions"> {
  const options = optionsResult.ok ? optionsResult.data : emptyCreationOptions;

  const pagination = classesResult.ok
    ? {
        page: classesResult.data.page,
        limit: classesResult.data.limit,
        total: classesResult.data.total,
      }
    : null;

  return {
    initialClasses: classesResult.ok ? classesResult.data.items : [],
    loadError: classesResult.ok ? null : classesResult.error.message,
    options,
    optionsError: optionsResult.ok ? null : optionsResult.error.message,
    filterOptionsError: semestersResult.ok ? null : semestersResult.error.message,
    filterSemesters: semestersResult.ok ? semestersResult.data : options.semesters,
    filters,
    pagination,
  };
}

type ClassesPageProps = {
  searchParams: Promise<z.input<typeof classesPageSearchParamsSchema>>;
};

export default async function ClassesPage({
  searchParams,
}: ClassesPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const params = classesPageSearchParamsSchema.parse(await searchParams);
  const page = readPageNumber(params.page);
  const filters = readClassListFilters(params);

  const [optionsResult, classesResult, semestersResult] = await Promise.all([
    courseDataService.classCreationOptions(identity.data),
    classesDataService.listClasses(identity.data, { ...filters, page }),
    listAllSemesters(identity.data),
  ]);

  if (classesResult.ok) {
    redirectToLastClassPage(
      classesResult.data.page,
      classesResult.data.total,
      classesResult.data.limit,
      filters,
    );
  }

  const screenProps = toClassesScreenProps(optionsResult, classesResult, semestersResult, filters);

  return (
    <ClassesScreen
      actions={{
        create: createClassAction,
        loadOptions: classCreationOptionsAction,
        update: updateClassInfoAction,
      }}
      {...screenProps}
    />
  );
}
