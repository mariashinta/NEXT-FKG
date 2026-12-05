import Link from "next/link";
import type { ClassContext } from "@/modules/classes";

type ClassAssignmentHeaderProps = {
  classItem: ClassContext;
};

type AssignmentSummaryProps = {
  canSave: boolean;
  disabled: boolean;
  isSaving: boolean;
  lecturerCount: number;
  pjmkCount: number;
  onSave: () => void;
};

function classTabs(classId: string) {
  const classPath = `/kelas/${classId}`;

  return [
    { href: classPath, label: "Info" },
    { href: `${classPath}/mahasiswa`, label: "Mahasiswa" },
    { href: `${classPath}/dosen`, label: "Dosen", active: true },
    { href: `${classPath}/dhk`, label: "Daftar Hadir Kuliah" },
    { href: `${classPath}/dhu`, label: "Daftar Hadir Ujian & Nilai" },
    { href: `${classPath}/nilai`, label: "Input Nilai" },
    { href: `${classPath}/arsip`, label: "Arsip Digital" },
  ];
}

export function ClassAssignmentHeader({
  classItem,
}: ClassAssignmentHeaderProps): React.JSX.Element {
  const semester = `${classItem.semester.term} ${classItem.semester.startYear}/${classItem.semester.endYear}`;

  return (
    <>
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
          Kelas / {classItem.name}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">Penugasan Dosen</h1>
        <p className="text-sm leading-6 text-slate-600">
          Tetapkan satu PJMK dan tim dosen pengampu. Dosen pengampu otomatis bertindak sebagai dosen
          penguji.
        </p>
      </header>

      <section
        aria-label="Informasi kelas"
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
            {classItem.name} · {classItem.course.code} · {classItem.program.name} · {semester}
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
          {classItem.semester.active ? "Aktif" : "Tidak aktif"}
        </span>
      </section>

      <nav
        aria-label="Navigasi detail kelas"
        className="flex flex-wrap gap-2 border-b border-slate-200"
      >
        {classTabs(classItem.id).map(({ href, label, active }) => (
          <Link
            key={href}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "border-b-2 border-teal-800 px-3 py-3 text-sm font-semibold text-teal-900"
                : "px-3 py-3 text-sm font-semibold text-slate-600 hover:text-teal-800"
            }
            href={href}
          >
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}

export function AssignmentSummary({
  canSave,
  disabled,
  isSaving,
  lecturerCount,
  pjmkCount,
  onSave,
}: AssignmentSummaryProps): React.JSX.Element {
  return (
    <section
      aria-labelledby="assignment-summary-heading"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <h2 className="text-lg font-bold text-slate-950" id="assignment-summary-heading">
        Ringkasan penugasan kelas
      </h2>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
          <dt className="text-slate-600">Dosen PJMK</dt>
          <dd className="font-semibold text-slate-900">{pjmkCount} dosen</dd>
        </div>
        <div className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
          <dt className="text-slate-600">Dosen Pengampu (sekaligus Penguji)</dt>
          <dd className="font-semibold text-slate-900">{lecturerCount} dosen</dd>
        </div>
      </dl>
      <div className="flex justify-end border-t border-slate-100 pt-4">
        <button
          className="min-h-11 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white transition hover:bg-teal-900 disabled:cursor-not-allowed disabled:bg-slate-300"
          disabled={!canSave || disabled || isSaving}
          onClick={onSave}
          type="button"
        >
          {isSaving ? "Menyimpan penugasan..." : "Simpan penugasan"}
        </button>
      </div>
    </section>
  );
}
