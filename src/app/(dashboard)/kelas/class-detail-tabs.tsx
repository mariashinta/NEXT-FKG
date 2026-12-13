import Link from "next/link";
import type { UUID } from "@/modules/classes";

export type ClassDetailTab =
  | "information"
  | "students"
  | "lecturers"
  | "dhk"
  | "dhu"
  | "grades"
  | "archives";

const tabs: { id: ClassDetailTab; label: string; href: string }[] = [
  { id: "information", label: "Info", href: "" },
  { id: "students", label: "Mahasiswa", href: "/mahasiswa" },
  { id: "lecturers", label: "Dosen", href: "/dosen" },
  { id: "dhk", label: "Daftar Hadir Kuliah", href: "/dhk" },
  { id: "dhu", label: "Daftar Hadir Ujian & Nilai", href: "/dhu" },
  { id: "grades", label: "Input Nilai", href: "/nilai" },
  { id: "archives", label: "Arsip Digital", href: "/arsip" },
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
    <nav aria-label="Navigasi detail kelas" className="flex overflow-x-auto border-b border-line">
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;

        return (
          <Link
            aria-current={isActive ? "page" : undefined}
            className={
              isActive
                ? "shrink-0 whitespace-nowrap border-b-2 border-gold px-[11px] py-[9px] pb-[10px] text-[10px] font-bold text-navy focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue"
                : "shrink-0 whitespace-nowrap border-b-2 border-transparent px-[11px] py-[9px] pb-[10px] text-[10px] font-bold text-muted transition hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue"
            }
            href={classPath + tab.href}
            key={tab.id}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
