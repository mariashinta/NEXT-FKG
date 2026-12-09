import { redirect } from "next/navigation";
import { archiveSummaryService } from "@/server/archive";
import { requireAdministrator } from "@/server/identity";
import { listAllSemesterOptions, listCourseStudyProgramOptions } from "@/server/master-data";
import {
  loadArchiveSummaryPageData,
  type ArchiveSearchParamsInput,
} from "./archive-summary-loader";
import { ArchiveSummaryScreen } from "./archive-summary-screen";

type ArchiveVerificationPageProps = {
  searchParams: Promise<ArchiveSearchParamsInput>;
};

export default async function ArchiveVerificationPage({
  searchParams,
}: ArchiveVerificationPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const pageData = await loadArchiveSummaryPageData(identity.data, await searchParams, {
    summaryService: archiveSummaryService,
    listSemesters: listAllSemesterOptions,
    listPrograms: listCourseStudyProgramOptions,
  });

  return <ArchiveSummaryScreen {...pageData} />;
}
