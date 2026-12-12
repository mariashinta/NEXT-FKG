import { redirect } from "next/navigation";
import { z } from "zod";
import {
  createStudentAction,
  removeStudentAction,
  updateStudentAction,
} from "@/app/actions/mahasiswa";
import type { Administrator } from "@/modules/identity";
import type { ProgramDto } from "@/modules/master-data";
import { studentFiltersSchema } from "@/modules/master-data";
import { programDataService, studentDataService } from "@/server/master-data";
import { requireAdministrator } from "@/server/identity";
import { MahasiswaScreen } from "./mahasiswa-screen";

const pageLimit = 25;

const singleSearchParameter = z.preprocess(
  (value) => (Array.isArray(value) ? value[0] : value),
  z.string().optional(),
);

async function listStudentPrograms(administrator: Administrator): Promise<ProgramDto[]> {
  const programs: ProgramDto[] = [];
  let page = 1;
  let total = 0;

  do {
    const result = await programDataService.list(administrator, { page, limit: 100 });

    if (!result.ok) throw new Error(result.error.message);

    programs.push(...result.data.items);
    total = result.data.total;
    page += 1;

    if (result.data.items.length === 0) break;
  } while (programs.length < total);

  return programs;
}

function optional(value: string | undefined): string | undefined {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
}

function parseFilters(parameters: Record<string, string | string[] | undefined>) {
  const requestedPage = Number(singleSearchParameter.parse(parameters.page) ?? 1);

  const parsed = studentFiltersSchema.safeParse({
    page: Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1,
    limit: pageLimit,
    search: optional(singleSearchParameter.parse(parameters.search)),
    programId: optional(singleSearchParameter.parse(parameters.programId)),
    status: optional(singleSearchParameter.parse(parameters.status)),
  });

  if (parsed.success) return parsed.data;

  return studentFiltersSchema.parse({ page: 1, limit: pageLimit });
}

function redirectToValidPage(filters: ReturnType<typeof parseFilters>, lastPage: number): void {
  if (filters.page <= lastPage) return;

  const query = new URLSearchParams();

  if (filters.search) query.set("search", filters.search);

  if (filters.programId) query.set("programId", filters.programId);

  if (filters.status) query.set("status", filters.status);

  if (lastPage > 1) query.set("page", String(lastPage));

  const queryString = query.toString();
  redirect(`/master-data/mahasiswa${queryString ? `?${queryString}` : ""}`);
}

export default async function MahasiswaPage(
  props: PageProps<"/master-data/mahasiswa">,
): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const parameters = await props.searchParams;
  const filters = parseFilters(parameters);

  const [students, programs] = await Promise.all([
    studentDataService.list(identity.data, filters),
    listStudentPrograms(identity.data),
  ]);

  if (!students.ok) throw new Error(students.error.message);

  const lastPage = Math.max(1, Math.ceil(students.data.total / students.data.limit));

  redirectToValidPage(filters, lastPage);

  return (
    <MahasiswaScreen
      key={`${filters.search ?? ""}:${filters.programId ?? ""}:${filters.status ?? ""}:${students.data.page}`}
      initialProgramId={filters.programId ?? ""}
      initialSearch={filters.search ?? ""}
      initialStatus={filters.status ?? ""}
      initialStudents={students.data.items}
      limit={students.data.limit}
      page={students.data.page}
      programs={programs}
      total={students.data.total}
      onCreate={createStudentAction}
      onRemove={removeStudentAction}
      onUpdate={updateStudentAction}
    />
  );
}
