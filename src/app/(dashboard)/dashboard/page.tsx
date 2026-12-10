import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { dashboardSummaryFixture } from "./dashboard-fixtures";
import { DashboardScreen } from "./dashboard-screen";

export default async function DashboardPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Mode demo. Angka dasbor masih contoh sampai data operasional terhubung.
      </p>
      <DashboardScreen summary={dashboardSummaryFixture} />
    </div>
  );
}
