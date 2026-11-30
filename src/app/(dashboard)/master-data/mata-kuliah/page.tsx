import { redirect } from "next/navigation";
import {
  createCourseAction,
  removeCourseAction,
  updateCourseAction,
} from "@/app/actions/mata-kuliah";
import { requireAdministrator } from "@/server/identity";
import { courseDataService, programDataService } from "@/server/master-data";
import { MataKuliahScreen } from "./mata-kuliah-screen";

export default async function MataKuliahPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const [courses, programs] = await Promise.all([
    courseDataService.list(identity.data, { limit: 100 }),
    programDataService.list(identity.data, { page: 1, limit: 100 }),
  ]);

  const loadError =
    courses.ok && programs.ok
      ? null
      : "Daftar mata kuliah belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.";

  return (
    <MataKuliahScreen
      initialCourses={courses.ok ? courses.data.items : []}
      programs={programs.ok ? programs.data.items : []}
      createCourse={createCourseAction}
      updateCourse={updateCourseAction}
      removeCourse={removeCourseAction}
      loadError={loadError}
    />
  );
}
