import { redirect } from "next/navigation";
import { z } from "zod";
import { courseFiltersSchema } from "@/modules/master-data";
import {
  createCourseAction,
  removeCourseAction,
  updateCourseAction,
} from "@/app/actions/mata-kuliah";
import { requireAdministrator } from "@/server/identity";
import { courseDataService, listCourseStudyProgramOptions } from "@/server/master-data";
import { MataKuliahScreen } from "./mata-kuliah-screen";

const searchParamSchema = z.union([z.string(), z.array(z.string())]).optional();

type MataKuliahPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function courseSearch(searchParam: string | string[] | undefined): string {
  const parsedSearch = searchParamSchema.safeParse(searchParam);
  const searchValue = parsedSearch.success ? parsedSearch.data : undefined;
  const rawSearch = Array.isArray(searchValue) ? searchValue.at(-1) : searchValue;
  const parsedFilters = courseFiltersSchema.safeParse({ limit: 100, search: rawSearch });

  return parsedFilters.success ? (parsedFilters.data.search ?? "") : "";
}

export default async function MataKuliahPage({
  searchParams,
}: MataKuliahPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const search = courseSearch((await searchParams).search);

  const [courses, programs] = await Promise.all([
    courseDataService.list(identity.data, { limit: 100, search: search || undefined }),
    listCourseStudyProgramOptions(identity.data),
  ]);

  const loadError =
    courses.ok && programs.ok
      ? null
      : "Daftar mata kuliah belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.";

  return (
    <MataKuliahScreen
      initialCourses={courses.ok ? courses.data.items : []}
      initialSearch={search}
      programs={programs.ok ? programs.data : []}
      createCourse={createCourseAction}
      updateCourse={updateCourseAction}
      removeCourse={removeCourseAction}
      loadError={loadError}
    />
  );
}
