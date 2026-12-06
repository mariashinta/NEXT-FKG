import Link from "next/link";
import type { ClassContext } from "@/modules/classes";
import { ClassDetailTabs } from "../../class-detail-tabs";

export function GradeSheetHeader({ classItem }: { classItem: ClassContext }): React.JSX.Element {
  const semesterLabel = `${classItem.semester.term} ${classItem.semester.startYear}/${classItem.semester.endYear}`;

  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-slate-600">
        <Link className="font-semibold text-teal-800 hover:underline" href="/kelas">
          Kelas
        </Link>
        <span aria-hidden="true" className="px-2">
          /
        </span>
        <Link
          className="font-semibold text-teal-800 hover:underline"
          href={`/kelas/${classItem.id}`}
        >
          {classItem.name}
        </Link>
        <span aria-hidden="true" className="px-2">
          /
        </span>
        <span>Input Nilai</span>
      </nav>

      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
          Manajemen Kelas / Evaluasi
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">Input Nilai</h1>
        <p className="text-sm leading-6 text-slate-600">
          Pilih cara input nilai: angka 0–100 atau nilai huruf, lalu simpan perubahan.
        </p>
      </header>

      <section
        aria-label="Konteks kelas"
        className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-teal-50 text-sm font-bold text-teal-900">
          {classItem.program.level}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-base font-bold text-slate-950">
            {classItem.course.name}
          </h2>
          <p className="mt-1 break-words text-xs leading-5 text-slate-600">
            {classItem.name} · {classItem.course.code} · {classItem.program.name} · {semesterLabel}
          </p>
        </div>
        <span
          className={
            classItem.semester.active
              ? "rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800"
              : "rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700"
          }
        >
          {classItem.semester.active ? "Aktif" : "Tidak aktif"}
        </span>
      </section>

      <ClassDetailTabs activeTab="grades" classId={classItem.id} />
    </>
  );
}
