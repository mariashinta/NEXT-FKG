import { redirect } from "next/navigation";
import { z } from "zod";
import {
  createStudentAction,
  removeStudentAction,
  updateStudentAction,
} from "@/app/actions/mahasiswa";
import type { Administrator } from "@/modules/identity";
import type { ProgramDto } from "@/modules/master-data";
import { programDataService, studentDataService } from "@/server/master-data";
import { requireAdministrator } from "@/server/identity";
import { MahasiswaScreen } from "./mahasiswa-screen";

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

export default async function MahasiswaPage(
  props: PageProps<"/master-data/mahasiswa">,
): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const parameters = await props.searchParams;
  const search = singleSearchParameter.parse(parameters.search)?.trim() ?? "";
  const pageParameter = singleSearchParameter.parse(parameters.page);
  const requestedPage = Number(pageParameter ?? 1);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const [students, programs] = await Promise.all([
    studentDataService.list(identity.data, { page, limit: 25, search }),
    listStudentPrograms(identity.data),
  ]);

  if (!students.ok) throw new Error(students.error.message);

  const lastPage = Math.max(1, Math.ceil(students.data.total / students.data.limit));

  if (students.data.page > lastPage) {
    const query = new URLSearchParams({ page: String(lastPage) });

    if (search) query.set("search", search);

    redirect(`/master-data/mahasiswa?${query.toString()}`);
  }

  return (
    <MahasiswaScreen
      key={`${search}:${page}`}
      initialSearch={search}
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
