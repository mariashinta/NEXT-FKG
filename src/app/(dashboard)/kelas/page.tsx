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

export default async function ClassesPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const [optionsResult, classesResult] = await Promise.all([
    courseDataService.classCreationOptions(identity.data),
    classesDataService.listClasses(identity.data),
  ]);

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
    />
  );
}
