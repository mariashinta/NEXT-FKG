import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";

const navigation = [
  { href: "/dashboard", label: "Dasbor" },
  { href: "/master-data/program-studi", label: "Data Master" },
  { href: "/kelas", label: "Kelas" },
  { href: "/operasional/formulir-nilai", label: "Dokumen Operasional" },
  { href: "/arsip/verifikasi", label: "Arsip" },
];

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): Promise<React.JSX.Element> {
  const result = await requireAdministrator();

  if (!result.ok) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <nav
          aria-label="Navigasi Administrator"
          className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-6 py-4"
        >
          <Link className="mr-3 font-semibold text-slate-950" href="/dashboard">
            NEXT FKG
          </Link>
          {navigation.map((item) => (
            <Link
              className="text-sm text-slate-700 hover:text-slate-950"
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      {children}
    </div>
  );
}
