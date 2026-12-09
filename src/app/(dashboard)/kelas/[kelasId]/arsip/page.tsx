import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import {
  getArchiveOperationAction,
  getClassArchiveSnapshotAction,
  removeArchiveAction,
} from "@/app/actions/archive";
import type { ClassContext } from "@/modules/classes";
import { archiveHistoryService } from "@/server/archive";
import { classesDataService } from "@/server/classes";
import { requireAdministrator } from "@/server/identity";
import { ClassArchiveWiredScreen } from "./class-archive-wired-screen";

type ClassArchivePageProps = {
  params: Promise<{ kelasId: string }>;
};

function isNotFoundResult(result: { ok: boolean; error?: { code: string } }): boolean {
  return !result.ok && result.error?.code === "NOT_FOUND";
}

function renderArchiveLoadError(message: string): React.JSX.Element {
  return (
    <main className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-8" role="alert">
      <h1 className="text-lg font-semibold text-rose-900">Arsip kelas belum dapat dimuat.</h1>
      <p className="mt-1 text-sm text-rose-800">{message}</p>
    </main>
  );
}

function renderArchiveScreenError(
  classItem: ClassContext,
  error: { code: string; message: string },
  classId: string,
): React.JSX.Element {
  return (
    <ClassArchiveWiredScreen
      checkOperationAction={getArchiveOperationAction.bind(null, classId)}
      classItem={classItem}
      initialEntries={[]}
      initialError={{ code: error.code, message: error.message }}
      refreshHistoryAction={getClassArchiveSnapshotAction.bind(null, classId)}
      removeArchiveAction={removeArchiveAction}
    />
  );
}

export default async function ClassArchivePage({
  params,
}: ClassArchivePageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) redirect("/login");

  const { kelasId } = await params;
  const parsedId = z.uuid().safeParse(kelasId);

  if (!parsedId.success) notFound();

  const [classResult, historyResult, lastChangedAtResult] = await Promise.all([
    classesDataService.getClassContext(identity.data, parsedId.data),
    archiveHistoryService.listHistory(identity.data, parsedId.data),
    archiveHistoryService.getLastChangedAt(identity.data, parsedId.data),
  ]);

  if (
    isNotFoundResult(classResult) ||
    isNotFoundResult(historyResult) ||
    isNotFoundResult(lastChangedAtResult)
  ) {
    notFound();
  }

  if (!classResult.ok) return renderArchiveLoadError(classResult.error.message);

  if (!historyResult.ok) {
    return renderArchiveScreenError(classResult.data, historyResult.error, parsedId.data);
  }

  if (!lastChangedAtResult.ok) {
    return renderArchiveScreenError(classResult.data, lastChangedAtResult.error, parsedId.data);
  }

  return (
    <ClassArchiveWiredScreen
      checkOperationAction={getArchiveOperationAction.bind(null, parsedId.data)}
      classItem={classResult.data}
      initialEntries={historyResult.data}
      initialLastChangedAt={lastChangedAtResult.data}
      refreshHistoryAction={getClassArchiveSnapshotAction.bind(null, parsedId.data)}
      removeArchiveAction={removeArchiveAction}
    />
  );
}
