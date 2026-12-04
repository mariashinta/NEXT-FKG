import Link from "next/link";
import type { UUID } from "@/modules/classes";

export type ClassDetailTab = "information" | "students" | "lecturers" | "grades" | "archives";

const tabs: { id: ClassDetailTab; label: string; href: string }[] = [
  { id: "information", label: "Informasi Kelas", href: "" },
  { id: "students", label: "Mahasiswa", href: "/mahasiswa" },
  { id: "lecturers", label: "Dosen", href: "/dosen" },
  { id: "grades", label: "Nilai", href: "/nilai" },
  { id: "archives", label: "Arsip", href: "/arsip" },
];

export function ClassDetailTabs({
  activeTab,
  classId,
}: {
  activeTab: ClassDetailTab;
  classId: UUID;
}): React.JSX.Element {
  const classPath = "/kelas/" + classId;

  return (
    <nav
      aria-label="Navigasi detail kelas"
      className="flex flex-wrap gap-2 border-b border-slate-200"
    >
      {tabs.map((tab) => (
        <Link
          aria-current={tab.id === activeTab ? "page" : undefined}
          className={
            tab.id === activeTab
              ? "border-b-2 border-teal-800 px-4 py-3 text-sm font-semibold text-teal-900"
              : "px-4 py-3 text-sm font-semibold text-slate-600 hover:text-teal-800"
          }
          href={classPath + tab.href}
          key={tab.id}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
