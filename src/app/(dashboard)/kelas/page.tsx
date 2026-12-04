import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import {
  classCreationOptionsAction,
  createClassAction,
  updateClassInfoAction,
} from "@/app/actions/classes";
import { classesDataService } from "@/server/classes";
import { courseDataService } from "@/server/master-data";
import { ClassesScreen } from "./classes-screen";

const emptyCreationOptions = { semesters: [], programs: [], courses: [] };

function redirectToLastClassPage(page: number, total: number, limit: number): void {
  const lastPage = Math.max(1, Math.ceil(total / limit));

  if (page > lastPage) {
    redirect(`/kelas?page=${lastPage}`);
  }
}

type ClassesPageProps = {
  searchParams: Promise<{ page?: string | string[] }>;
};

export default async function ClassesPage({
  searchParams,
}: ClassesPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const requestedPage = Number((await searchParams).page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const [optionsResult, classesResult] = await Promise.all([
    courseDataService.classCreationOptions(identity.data),
    classesDataService.listClasses(identity.data, { page }),
  ]);

  if (classesResult.ok) {
    redirectToLastClassPage(
      classesResult.data.page,
      classesResult.data.total,
      classesResult.data.limit,
    );
  }

  return (
    <ClassesScreen
      actions={{
        create: createClassAction,
        loadOptions: classCreationOptionsAction,
        update: updateClassInfoAction,
      }}
      initialClasses={classesResult.ok ? classesResult.data.items : []}
      loadError={classesResult.ok ? null : classesResult.error.message}
      options={optionsResult.ok ? optionsResult.data : emptyCreationOptions}
      optionsError={optionsResult.ok ? null : optionsResult.error.message}
      pagination={
        classesResult.ok
          ? {
              page: classesResult.data.page,
              limit: classesResult.data.limit,
              total: classesResult.data.total,
            }
          : null
      }
    />
  );
}
