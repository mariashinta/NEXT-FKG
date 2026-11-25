import { Search } from "lucide-react";
import type { ProgramDto } from "@/modules/master-data";
import { ProgramStudiTable } from "./program-studi-table";

type ProgramStudiListStateProps = {
  loadError: string | null;
  programs: ProgramDto[];
  search: string;
  level: string;
  visiblePrograms: ProgramDto[];
  onDetails: (program: ProgramDto) => void;
  onEdit: (program: ProgramDto) => void;
  onRemove: (program: ProgramDto) => void;
};

export function ProgramStudiListState({
  loadError,
  programs,
  search,
  level,
  visiblePrograms,
  onDetails,
  onEdit,
  onRemove,
}: ProgramStudiListStateProps): React.JSX.Element {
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

  if (visiblePrograms.length === 0) {
    const noPrograms = programs.length === 0 && search.length === 0 && level.length === 0;

    return (
      <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
        <div
          aria-hidden="true"
          className="grid size-12 place-items-center rounded-2xl bg-teal-50 text-teal-800"
        >
          <Search size={20} />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900">
          {noPrograms ? "Belum ada program studi." : "Program studi tidak ditemukan."}
        </h2>
        <p className="mt-1 max-w-md text-sm leading-6 text-slate-600">
          {noPrograms
            ? "Tambahkan program studi untuk mulai mengelola data master."
            : "Ubah kata kunci atau jenjang pencarian, lalu coba lagi."}
        </p>
      </div>
    );
  }

  return (
    <ProgramStudiTable
      onDetails={onDetails}
      onEdit={onEdit}
      onRemove={onRemove}
      programs={visiblePrograms}
    />
  );
}
