import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { DashboardNavigation } from "./dashboard-navigation";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): Promise<React.JSX.Element> {
  const result = await requireAdministrator();

  if (!result.ok) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-3 px-5 py-3 sm:gap-x-5 sm:px-8 sm:py-4">
          <Link className="inline-flex items-center gap-3" href="/dashboard">
            <span className="grid size-10 place-items-center rounded-xl bg-[#0b4544] text-sm font-bold text-white">
              N
            </span>
            <span>
              <span className="block text-sm font-bold tracking-wide text-slate-950">NEXT</span>
              <span className="block text-[0.6rem] font-semibold tracking-[0.2em] text-slate-500">
                FKG
              </span>
            </span>
          </Link>

          <DashboardNavigation />

          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm font-medium text-slate-600 sm:inline">
              Administrator
            </span>
            <button
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
              type="button"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-7xl px-5 py-7 sm:px-8 sm:py-9">{children}</div>
    </div>
  );
}
