import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { classCreationOptionsAction, updateClassInfoAction } from "@/app/actions/classes";
import { archiveHistoryService } from "@/server/archive";
import { classesDataService } from "@/server/classes";
import { requireAdministrator } from "@/server/identity";
import { courseDataService } from "@/server/master-data";
import { ClassDetailScreen } from "../class-detail-screen";
import type { ClassDetailArchiveStatus } from "../class-detail-screen";
import { deriveArchiveStatusSummary } from "./arsip/class-archive-helpers";

type ClassDetailPageProps = {
  params: Promise<{ kelasId: string }>;
};

export default async function ClassDetailPage({
  params,
}: ClassDetailPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const { kelasId } = await params;

  const parsedId = z.uuid().safeParse(kelasId);

  if (!parsedId.success) notFound();

  const result = await classesDataService.getClassContext(identity.data, parsedId.data);

  if (!result.ok && result.error.code === "NOT_FOUND") notFound();

  if (!result.ok) {
    return (
      <main className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-8" role="alert">
        <h1 className="text-lg font-semibold text-rose-900">Rincian kelas belum dapat dimuat.</h1>
        <p className="mt-1 text-sm text-rose-800">{result.error.message}</p>
      </main>
    );
  }

  const classItem = result.data;

  const [optionsResult, historyResult] = await Promise.all([
    courseDataService.classCreationOptions(identity.data, { programId: classItem.programId }),
    archiveHistoryService.listHistory(identity.data, classItem.id),
  ]);

  let archiveStatus: ClassDetailArchiveStatus = { dhk: "menunggu", dhun: "menunggu" };
  let archiveStatusError: string | null = null;

  if (historyResult.ok) {
    const summary = deriveArchiveStatusSummary(historyResult.data, classItem.id);

    archiveStatus = { dhk: summary.dhk, dhun: summary.dhun };
  } else {
    archiveStatusError = historyResult.error.message;
  }

  return (
    <ClassDetailScreen
      archiveStatus={archiveStatus}
      archiveStatusError={archiveStatusError}
      classItem={classItem}
      edit={
        optionsResult.ok
          ? {
              loadOptions: classCreationOptionsAction,
              options: optionsResult.data,
              update: updateClassInfoAction,
            }
          : null
      }
    />
  );
}
