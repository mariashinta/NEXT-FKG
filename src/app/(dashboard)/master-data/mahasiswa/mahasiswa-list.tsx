import { Search } from "lucide-react";
import type { ProgramDto, StudentDto } from "@/modules/master-data";

const statusLabels: Record<StudentDto["status"], string> = {
  aktif: "Aktif",
  cuti: "Cuti",
  lulus: "Lulus",
  mengundurkan_diri: "Mengundurkan diri",
};

function EmptyStudentList({ filtered }: { filtered: boolean }): React.JSX.Element {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
      <div
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-2xl bg-teal-50 text-teal-800"
      >
        <Search size={20} />
      </div>
      <h2 className="mt-4 text-base font-semibold text-slate-900">
        {filtered ? "Mahasiswa tidak ditemukan." : "Belum ada mahasiswa."}
      </h2>
      <p className="mt-1 max-w-md text-sm leading-6 text-slate-600">
        {filtered
          ? "Ubah pencarian NIM atau nama mahasiswa."
          : "Tambahkan mahasiswa untuk mulai mengelola data master."}
      </p>
    </div>
  );
}

export function MahasiswaList({
  students,
  programs,
  filtered,
  loadError,
  onEdit,
  onRemove,
}: {
  students: StudentDto[];
  programs: ProgramDto[];
  filtered: boolean;
  loadError: string | null;
  onEdit: (student: StudentDto) => void;
  onRemove: (student: StudentDto) => void;
}): React.JSX.Element {
  if (loadError) {
    return (
      <div
        className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        role="alert"
      >
        {loadError}
      </div>
    );
  }

  if (students.length === 0) return <EmptyStudentList filtered={filtered} />;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px] border-collapse text-left">
        <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-6 py-3" scope="col">
              NIM
            </th>
            <th className="px-6 py-3" scope="col">
              Nama mahasiswa
            </th>
            <th className="px-6 py-3" scope="col">
              Angkatan
            </th>
            <th className="px-6 py-3" scope="col">
              Program Studi
            </th>
            <th className="px-6 py-3" scope="col">
              Status
            </th>
            <th className="px-6 py-3 text-right" scope="col">
              Aksi
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
          {students.map((student) => {
            const program = programs.find((candidate) => candidate.id === student.programId);

            return (
              <tr className="align-top transition hover:bg-slate-50/80" key={student.id}>
                <th className="px-6 py-4 font-semibold text-slate-950" scope="row">
                  {student.nim}
                </th>
                <td className="px-6 py-4">{student.name}</td>
                <td className="px-6 py-4">{student.cohortYear}</td>
                <td className="px-6 py-4">
                  {program ? (
                    <span>
                      <span className="font-semibold text-slate-800">{program.code}</span>
                      <span className="mt-1 block text-xs leading-5 text-slate-500">
                        {program.name}
                      </span>
                    </span>
                  ) : (
                    <span className="font-medium text-rose-700">Program Studi tidak ditemukan</span>
                  )}
                </td>
                <td className="px-6 py-4">{statusLabels[student.status]}</td>
                <td className="px-6 py-4">
                  <div className="flex justify-end gap-2">
                    <button
                      aria-label={`Ubah ${student.nim}`}
                      className="min-h-9 rounded-lg px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                      onClick={() => onEdit(student)}
                      type="button"
                    >
                      Ubah
                    </button>
                    <button
                      aria-label={`Hapus ${student.nim}`}
                      className="min-h-9 rounded-lg px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                      onClick={() => onRemove(student)}
                      type="button"
                    >
                      Hapus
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
