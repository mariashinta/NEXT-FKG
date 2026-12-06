import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getGradeSheetAction, saveGradeEditsAction } from "@/app/actions/grades";
import { classesDataService } from "@/server/classes";
import { gradesDataService } from "@/server/grades";
import { requireAdministrator } from "@/server/identity";
import { GradeSheetScreen } from "./grade-sheet-screen";

type ClassGradesPageProps = {
  params: Promise<{ kelasId: string }>;
};

function loadError(message: string): React.JSX.Element {
  return (
    <main className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-8" role="alert">
      <h1 className="text-lg font-semibold text-rose-900">Lembar nilai belum dapat dimuat.</h1>
      <p className="mt-1 text-sm text-rose-800">{message}</p>
    </main>
  );
}

export default async function ClassGradesPage({
  params,
}: ClassGradesPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const { kelasId } = await params;
  const parsedId = z.uuid().safeParse(kelasId);

  if (!parsedId.success) notFound();

  const [classResult, sheetResult] = await Promise.all([
    classesDataService.getClassContext(identity.data, parsedId.data),
    gradesDataService.getGradeSheet(identity.data, parsedId.data),
  ]);

  if (
    (!classResult.ok && classResult.error.code === "NOT_FOUND") ||
    (!sheetResult.ok && sheetResult.error.code === "NOT_FOUND")
  ) {
    notFound();
  }

  if (!classResult.ok) return loadError(classResult.error.message);

  if (!sheetResult.ok) return loadError(sheetResult.error.message);

  return (
    <GradeSheetScreen
      classItem={classResult.data}
      initialSheet={sheetResult.data}
      onReload={getGradeSheetAction.bind(null, parsedId.data)}
      onSave={saveGradeEditsAction.bind(null, parsedId.data)}
    />
  );
}
