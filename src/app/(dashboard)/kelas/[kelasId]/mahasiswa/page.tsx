import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import {
  addClassStudentsAction,
  classCreationOptionsAction,
  loadEligibleClassStudentsAction,
  removeClassStudentAction,
  updateClassInfoAction,
} from "@/app/actions/classes";
import { ClassRosterScreen } from "./class-roster-screen";
import { classesDataService } from "@/server/classes";
import { courseDataService, listCourseStudyProgramOptions } from "@/server/master-data";
import { requireAdministrator } from "@/server/identity";

type ClassStudentsPageProps = { params: Promise<{ kelasId: string }> };

function loadError(message: string): React.JSX.Element {
  return (
    <main className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-8" role="alert">
      <h1 className="text-lg font-semibold text-rose-900">Roster kelas belum dapat dimuat.</h1>
      <p className="mt-1 text-sm text-rose-800">{message}</p>
    </main>
  );
}

export default async function ClassStudentsPage({
  params,
}: ClassStudentsPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const { kelasId } = await params;
  const parsedId = z.uuid().safeParse(kelasId);

  if (!parsedId.success) notFound();

  const [classResult, rosterResult, programsResult] = await Promise.all([
    classesDataService.getClassContext(identity.data, parsedId.data),
    classesDataService.listActiveRoster(identity.data, parsedId.data),
    listCourseStudyProgramOptions(identity.data),
  ]);

  if (!classResult.ok && classResult.error.code === "NOT_FOUND") notFound();

  if (!classResult.ok) return loadError(classResult.error.message);

  if (!rosterResult.ok) return loadError(rosterResult.error.message);

  if (!programsResult.ok) return loadError(programsResult.error.message);

  const optionsResult = await courseDataService.classCreationOptions(identity.data, {
    programId: classResult.data.programId,
  });

  const actions = {
    loadEligibleStudents: loadEligibleClassStudentsAction.bind(null, parsedId.data),
    addStudents: addClassStudentsAction.bind(null, parsedId.data),
    removeStudent: removeClassStudentAction.bind(null, parsedId.data),
  };

  return (
    <ClassRosterScreen
      actions={actions}
      classItem={classResult.data}
      edit={
        optionsResult.ok
          ? {
              loadOptions: classCreationOptionsAction,
              options: optionsResult.data,
              update: updateClassInfoAction,
            }
          : null
      }
      initialRoster={rosterResult.data}
      programs={programsResult.data}
    />
  );
}
