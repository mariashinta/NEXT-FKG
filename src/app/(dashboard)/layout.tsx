import { redirect } from "next/navigation";
import { signOutAction } from "@/app/actions/identity";
import { requireAdministrator } from "@/server/identity";
import { semesterDataService } from "@/server/master-data";
import { AdminSemesterIndicator, semesterIndicatorState } from "./admin-semester-indicator";
import { AdminBrand } from "./admin-brand";
import { AdminBreadcrumb } from "./admin-breadcrumb";
import { AdminProfile } from "./admin-profile";
import { DashboardNavigation, MobileAdminNavigation } from "./dashboard-navigation";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const activeSemesters = await semesterDataService.activeSemesters(identity.data);
  const semesterState = semesterIndicatorState(activeSemesters);

  return (
    <div className="min-h-screen bg-app text-ink">
      <aside
        aria-label="Navigasi utama"
        className="fixed inset-y-0 left-0 z-20 hidden w-[230px] flex-col overflow-y-auto bg-navy-deep px-[15px] pb-[18px] pt-6 text-[#d8e2ed] nav:flex min-[1081px]:w-[258px]"
      >
        <AdminBrand />
        <DashboardNavigation />
        <AdminProfile signOutAction={signOutAction} />
      </aside>

      <div className="min-w-0 nav:ml-[230px] min-[1081px]:ml-[258px]">
        <header className="sticky top-0 z-10 flex h-[60px] items-center justify-between gap-3 border-b border-line bg-white px-[15px] nav:h-[68px] nav:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <MobileAdminNavigation signOutAction={signOutAction} />
            <AdminBreadcrumb />
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <AdminSemesterIndicator state={semesterState} />
            <span
              aria-hidden="true"
              className="grid size-9 place-items-center rounded-full bg-[#d7e8f5] text-[11px] font-extrabold text-navy"
            >
              AA
            </span>
          </div>
        </header>
        <div className="mx-auto w-full max-w-[1460px] min-w-0 px-[15px] pb-9 pt-[22px] nav:px-8 nav:pb-12 nav:pt-[29px]">
          {children}
        </div>
      </div>
    </div>
  );
}
