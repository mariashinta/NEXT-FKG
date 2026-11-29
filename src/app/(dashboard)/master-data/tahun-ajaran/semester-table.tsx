"use client";

import { CalendarDays, Pencil, Trash2 } from "lucide-react";
import type { SemesterDto, UUID } from "@/modules/master-data";
import { semesterLabel } from "./semester-list-utils";

type SemesterTableProps = {
  semesters: SemesterDto[];
  onActivate: (semester: SemesterDto) => void;
  onEdit: (semester: SemesterDto) => void;
  onRemove: (semester: SemesterDto) => void;
  pendingSemesterId: UUID | null;
};

export function SemesterTable({
  semesters,
  onActivate,
  onEdit,
  onRemove,
  pendingSemesterId,
}: SemesterTableProps): React.JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[42rem] border-collapse text-left">
        <caption className="sr-only">Daftar semester</caption>
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-5 py-3 sm:px-6" scope="col">
              Tahun ajaran
            </th>
            <th className="px-5 py-3 sm:px-6" scope="col">
              Tipe semester
            </th>
            <th className="px-5 py-3 sm:px-6" scope="col">
              Status
            </th>
            <th className="px-5 py-3 sm:px-6" scope="col">
              Aksi
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {semesters.map((semester) => {
            const label = semesterLabel(semester);
            const pending = pendingSemesterId === semester.id;

            return (
              <tr className="align-middle text-sm text-slate-700" key={semester.id}>
                <td className="px-5 py-4 sm:px-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-800">
                      <CalendarDays aria-hidden="true" size={18} />
                    </span>
                    <span className="font-semibold text-slate-900">
                      {semester.startYear}/{semester.endYear}
                    </span>
                  </div>
                </td>
                <td className="px-5 py-4 sm:px-6">{semester.term}</td>
                <td className="px-5 py-4 sm:px-6">
                  <span
                    className={
                      semester.active
                        ? "inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800"
                        : "inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600"
                    }
                  >
                    {semester.active ? "Aktif" : "Tidak Aktif"}
                  </span>
                </td>
                <td className="px-5 py-4 sm:px-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      aria-label={`${semester.active ? "Nonaktifkan" : "Aktifkan"} ${label}`}
                      aria-busy={pending}
                      className="min-h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-60"
                      disabled={pendingSemesterId !== null}
                      onClick={() => onActivate(semester)}
                      type="button"
                    >
                      {semester.active ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                    <button
                      aria-label={`Ubah ${label}`}
                      className="grid size-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-60"
                      disabled={pendingSemesterId !== null}
                      onClick={() => onEdit(semester)}
                      type="button"
                    >
                      <Pencil aria-hidden="true" size={16} />
                    </button>
                    <button
                      aria-label={`Hapus ${label}`}
                      className="grid size-9 place-items-center rounded-lg text-rose-700 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700 disabled:cursor-wait disabled:opacity-60"
                      disabled={pendingSemesterId !== null}
                      onClick={() => onRemove(semester)}
                      type="button"
                    >
                      <Trash2 aria-hidden="true" size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
