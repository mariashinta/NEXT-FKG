import { redirect } from "next/navigation";
import { searchClassShortcutOptionsAction } from "@/app/actions/classes";
import { createDashboardService } from "@/modules/dashboard";
import { PostgresDashboardRepository } from "@/modules/dashboard/server";
import { requireAdministrator } from "@/server/identity";
import { listAllSemesterOptions } from "@/server/master-data";
import { DashboardScreen } from "./dashboard-screen";
import { latestActiveSemesterId } from "./dashboard-class-shortcut-types";

const dashboardService = createDashboardService(new PostgresDashboardRepository());

export default async function DashboardPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const [summary, semesters] = await Promise.all([
    dashboardService.getOperationalSummary(identity.data),
    listAllSemesterOptions(identity.data),
  ]);

  const classShortcut = {
    semesters: semesters.ok ? semesters.data : [],
    defaultSemesterId: semesters.ok ? latestActiveSemesterId(semesters.data) : "",
    semestersError: semesters.ok ? null : semesters.error.message,
    load: searchClassShortcutOptionsAction,
  };

  return (
    <div className="space-y-4">
      {summary.ok ? (
        <DashboardScreen classShortcut={classShortcut} summary={summary.data} />
      ) : (
        <DashboardScreen classShortcut={classShortcut} loadError={summary.error.message} />
      )}
    </div>
  );
}
