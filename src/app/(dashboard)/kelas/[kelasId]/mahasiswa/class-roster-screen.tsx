"use client";

import Link from "next/link";
import { useState } from "react";
import type { ActiveRoster, ClassContext, RosterMember } from "@/modules/classes";
import type { ProgramDto } from "@/modules/master-data";
import { ClassDetailTabs } from "../../class-detail-tabs";
import { StudentEnrollmentDialog } from "./student-enrollment-dialog";
import { StudentRemovalDialog } from "./student-removal-dialog";
import type { ClassRosterActions } from "./student-roster-types";

export type ClassRosterScreenProps = {
  actions: ClassRosterActions;
  classItem: ClassContext;
  initialRoster: ActiveRoster;
  loadError?: string | null;
  onRetry?: () => void;
  programs: ProgramDto[];
};

function RosterLoadingError({ onRetry }: { onRetry?: () => void }): React.JSX.Element {
  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-6" role="alert">
      <p className="text-sm font-medium text-rose-800">Roster kelas belum dapat dimuat.</p>
      <button
        className="mt-3 text-sm font-semibold text-rose-900 underline underline-offset-2"
        onClick={onRetry ?? (() => window.location.reload())}
        type="button"
      >
        Coba lagi
      </button>
    </div>
  );
}

function ActiveRosterTable({
  onRemove,
  students,
}: {
  onRemove: (student: RosterMember) => void;
  students: RosterMember[];
}): React.JSX.Element {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[36rem] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">NIM</th>
            <th className="px-4 py-3">Nama Mahasiswa</th>
            <th className="px-4 py-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {students.map((student) => (
            <tr className="text-slate-700" key={student.studentId}>
              <td className="px-4 py-3 font-medium">{student.nim}</td>
              <td className="px-4 py-3">{student.name}</td>
              <td className="px-4 py-3 text-right">
                <button
                  aria-label={`Keluarkan ${student.name} (${student.nim})`}
                  className="rounded-lg px-3 py-2 font-semibold text-rose-700 hover:bg-rose-50"
                  onClick={() => onRemove(student)}
                  type="button"
                >
                  Keluarkan peserta
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ClassRosterScreen({
  actions,
  classItem,
  initialRoster,
  loadError = null,
  onRetry,
  programs,
}: ClassRosterScreenProps): React.JSX.Element {
  const [roster, setRoster] = useState(initialRoster);
  const [isEnrollmentOpen, setIsEnrollmentOpen] = useState(false);
  const [studentToRemove, setStudentToRemove] = useState<RosterMember | null>(null);

  function acceptRoster(nextRoster: ActiveRoster): void {
    setRoster(nextRoster);
    setIsEnrollmentOpen(false);
    setStudentToRemove(null);
  }

  function closeRemoval(): void {
    setStudentToRemove(null);
  }

  return (
    <main className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-600">
        <Link className="font-semibold text-teal-800 hover:underline" href="/kelas">
          Kelas
        </Link>
        <span aria-hidden="true" className="px-2">
          /
        </span>
        <span>{classItem.name}</span>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
            Rincian kelas
          </p>
          <h1 className="mt-2 break-words text-3xl font-bold tracking-tight text-slate-950">
            {classItem.name}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Kelola mahasiswa yang terdaftar pada kelas ini.
          </p>
        </div>
        <button
          className="min-h-11 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          onClick={() => setIsEnrollmentOpen(true)}
          type="button"
        >
          Tambah Peserta
        </button>
      </header>

      <ClassDetailTabs activeTab="students" classId={classItem.id} />

      <section
        aria-labelledby="class-roster-title"
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-950" id="class-roster-title">
              Daftar Mahasiswa
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Jumlah peserta aktif: {roster.students.length}
            </p>
          </div>
        </div>

        {loadError ? (
          <RosterLoadingError onRetry={onRetry} />
        ) : roster.students.length ? (
          <ActiveRosterTable onRemove={setStudentToRemove} students={roster.students} />
        ) : (
          <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">
            Belum ada peserta kelas.
          </p>
        )}
      </section>

      {isEnrollmentOpen ? (
        <StudentEnrollmentDialog
          actions={actions}
          cohortYear={classItem.cohortYear}
          currentProgramId={classItem.programId}
          enrolledIds={new Set(roster.students.map((student) => student.studentId))}
          onAdded={acceptRoster}
          onClose={() => setIsEnrollmentOpen(false)}
          onStaleRoster={() => window.location.reload()}
          programs={programs}
        />
      ) : null}

      {studentToRemove ? (
        <StudentRemovalDialog
          onClose={closeRemoval}
          onRemove={actions.removeStudent}
          onRemoved={acceptRoster}
          student={studentToRemove}
        />
      ) : null}
    </main>
  );
}
