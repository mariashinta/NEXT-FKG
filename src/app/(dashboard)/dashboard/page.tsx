import { redirect } from "next/navigation";
import { createDashboardService } from "@/modules/dashboard";
import { PostgresDashboardRepository } from "@/modules/dashboard/server";
import { requireAdministrator } from "@/server/identity";
import { DashboardScreen } from "./dashboard-screen";

const dashboardService = createDashboardService(new PostgresDashboardRepository());

export default async function DashboardPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const summary = await dashboardService.getOperationalSummary(identity.data);

  return (
    <div className="space-y-4">
      {summary.ok ? (
        <DashboardScreen summary={summary.data} />
      ) : (
        <DashboardScreen loadError={summary.error.message} />
      )}
    </div>
  );
}
