import { redirect } from "next/navigation";
import { z } from "zod";
import {
  createStudentAction,
  removeStudentAction,
  updateStudentAction,
} from "@/app/actions/mahasiswa";
import { programDataService, studentDataService } from "@/server/master-data";
import { requireAdministrator } from "@/server/identity";
import { MahasiswaScreen } from "./mahasiswa-screen";

const singleSearchParameter = z.preprocess(
  (value) => (Array.isArray(value) ? value[0] : value),
  z.string().optional(),
);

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
    programDataService.list(identity.data, { page: 1, limit: 100 }),
  ]);

  if (!students.ok) throw new Error(students.error.message);

  if (!programs.ok) throw new Error(programs.error.message);

  return (
    <MahasiswaScreen
      key={`${search}:${page}`}
      initialSearch={search}
      initialStudents={students.data.items}
      limit={students.data.limit}
      page={students.data.page}
      programs={programs.data.items}
      total={students.data.total}
      onCreate={createStudentAction}
      onRemove={removeStudentAction}
      onUpdate={updateStudentAction}
    />
  );
}
