import { Search } from "lucide-react";
import type { CourseDto, ProgramDto } from "@/modules/master-data";

type MataKuliahListProps = {
  courses: CourseDto[];
  programs: ProgramDto[];
  filtered: boolean;
  loadError: string | null;
  onDetails: (course: CourseDto) => void;
  onEdit: (course: CourseDto) => void;
  onRemove: (course: CourseDto) => void;
};

function EmptyCourseList({ filtered }: { filtered: boolean }): React.JSX.Element {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
      <div
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-2xl bg-teal-50 text-teal-800"
      >
        <Search size={20} />
      </div>
      <h2 className="mt-4 text-base font-semibold text-slate-900">
        {filtered ? "Mata kuliah tidak ditemukan." : "Belum ada mata kuliah."}
      </h2>
      <p className="mt-1 max-w-md text-sm leading-6 text-slate-600">
        {filtered
          ? "Ubah pencarian atau Program Studi yang dipilih."
          : "Tambahkan mata kuliah untuk mulai mengelola data master."}
      </p>
    </div>
  );
}

export function MataKuliahList({
  courses,
  programs,
  filtered,
  loadError,
  onDetails,
  onEdit,
  onRemove,
}: MataKuliahListProps): React.JSX.Element {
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

  if (courses.length === 0) return <EmptyCourseList filtered={filtered} />;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-left">
        <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-6 py-3" scope="col">
              Kode
            </th>
            <th className="px-6 py-3" scope="col">
              Nama mata kuliah
            </th>
            <th className="px-6 py-3" scope="col">
              Program Studi
            </th>
            <th className="px-6 py-3 text-right" scope="col">
              Aksi
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
          {courses.map((course) => {
            const program = programs.find((candidate) => candidate.id === course.programId);

            return (
              <tr className="align-top transition hover:bg-slate-50/80" key={course.id}>
                <th className="px-6 py-4 font-semibold text-slate-950" scope="row">
                  {course.code}
                </th>
                <td className="px-6 py-4">{course.name}</td>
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
                <td className="px-6 py-4">
                  <div className="flex justify-end gap-2">
                    <button
                      aria-label={`Lihat ${course.code}`}
                      className="min-h-9 rounded-lg px-3 text-xs font-semibold text-teal-800 transition hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                      onClick={() => onDetails(course)}
                      type="button"
                    >
                      Rincian
                    </button>
                    <button
                      aria-label={`Ubah ${course.code}`}
                      className="min-h-9 rounded-lg px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                      onClick={() => onEdit(course)}
                      type="button"
                    >
                      Ubah
                    </button>
                    <button
                      aria-label={`Hapus ${course.code}`}
                      className="min-h-9 rounded-lg px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                      onClick={() => onRemove(course)}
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
