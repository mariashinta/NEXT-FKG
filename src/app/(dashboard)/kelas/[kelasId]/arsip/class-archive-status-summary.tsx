"use client";

import Link from "next/link";
import type { ArchiveStatus } from "@/modules/archive";
import type { ClassContext } from "@/modules/classes";
import { ClassDetailTabs } from "../../class-detail-tabs";
import {
  formatArchiveStatusLabel,
  formatArchiveTimestamp,
  type DerivedArchiveStatusSummary,
} from "./class-archive-helpers";

function statusBadgeClass(status: ArchiveStatus): string {
  return status === "sudah_unggah"
    ? "bg-emerald-50 text-emerald-900 border-emerald-200"
    : "bg-amber-50 text-amber-900 border-amber-200";
}

export function ClassArchiveHeader({ classItem }: { classItem: ClassContext }): React.JSX.Element {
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
        <span>Arsip Digital</span>
      </nav>

      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
          Dokumen / rincian arsip kelas
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">Riwayat Arsip Kelas</h1>
        <p className="text-sm leading-6 text-slate-600">
          Riwayat dokumen DHK dan DHUN yang diunggah untuk kelas ini.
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
      </section>

      <ClassDetailTabs activeTab="archives" classId={classItem.id} />
    </>
  );
}

export function ClassArchiveStatusSummary({
  summary,
}: {
  summary: DerivedArchiveStatusSummary;
}): React.JSX.Element {
  return (
    <section aria-label="Status arsip kelas" className="grid gap-4 sm:grid-cols-3">
      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
          DHK · Daftar Hadir Kuliah
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${statusBadgeClass(summary.dhk)}`}
            data-testid="archive-status-dhk"
          >
            {formatArchiveStatusLabel(summary.dhk)}
          </span>
        </div>
      </article>

      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
          DHUN · Daftar Hadir Ujian dan Nilai
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${statusBadgeClass(summary.dhun)}`}
            data-testid="archive-status-dhun"
          >
            {formatArchiveStatusLabel(summary.dhun)}
          </span>
        </div>
      </article>

      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
          Kelengkapan arsip
        </p>
        <p className="mt-2 text-2xl font-bold text-slate-950" data-testid="archive-completeness">
          {summary.completedKinds}/2
        </p>
        <p className="mt-1 text-xs text-slate-600" data-testid="archive-last-changed">
          Pembaruan terakhir: {formatArchiveTimestamp(summary.lastChangedAt)}
        </p>
      </article>
    </section>
  );
}
