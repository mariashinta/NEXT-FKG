import Link from "next/link";
import type { ClassContext } from "@/modules/classes";
import { ClassDetailTabs } from "../../class-detail-tabs";
import type { GradeInputMethod } from "./grade-sheet-types";

function modeHint(mode: GradeInputMethod): string {
  if (mode === "huruf") {
    return "Pilih nilai huruf secara langsung. Nilai angka tidak dibuat otomatis; baris lain yang tidak diubah tetap tersimpan.";
  }

  return "Nilai huruf dihitung otomatis sesuai rentang konversi. Metode ini berlaku pada baris yang diubah.";
}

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

export function GradeSheetModeControls({
  mode,
  disabled,
  onModeChange,
}: {
  mode: GradeInputMethod;
  disabled: boolean;
  onModeChange: (mode: GradeInputMethod) => void;
}): React.JSX.Element {
  return (
    <>
      <section
        aria-label="Pemilihan metode penilaian"
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end sm:gap-4 sm:p-6"
      >
        <div className="grid w-full min-w-0 gap-2 sm:w-72 sm:shrink-0">
          <label className="text-sm font-semibold text-slate-800" htmlFor="score-entry-mode">
            Jenis input nilai
          </label>
          <select
            aria-describedby="score-mode-hint"
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
            disabled={disabled}
            id="score-entry-mode"
            onChange={(event) => {
              onModeChange(event.currentTarget.value === "huruf" ? "huruf" : "angka");
            }}
            value={mode}
          >
            <option value="angka">Nilai angka</option>
            <option value="huruf">Nilai huruf</option>
          </select>
        </div>
        <p className="min-w-0 flex-1 text-sm leading-6 text-slate-600" id="score-mode-hint">
          {modeHint(mode)}
        </p>
      </section>

      <p className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm leading-6 text-sky-900">
        A ≥ 85 · B+ ≥ 75 · B ≥ 65 · C+ ≥ 55 · C ≥ 45 · D ≥ 35 · E &lt; 35. Nilai disimpan setelah
        konfirmasi.
      </p>
    </>
  );
}
