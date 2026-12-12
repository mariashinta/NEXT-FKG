import { Search } from "lucide-react";
import type { ProgramDto } from "@/modules/master-data";
import { MasterDataEmptyState, MasterDataNotice } from "../master-data-patterns";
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
      <div className="p-3">
        <MasterDataNotice role="alert" tone="danger">
          {loadError}
        </MasterDataNotice>
      </div>
    );
  }

  if (visiblePrograms.length === 0) {
    const noPrograms = programs.length === 0 && search.length === 0 && level.length === 0;

    return (
      <MasterDataEmptyState
        description={
          noPrograms
            ? "Tambahkan program studi untuk mulai mengelola data master."
            : "Ubah kata kunci atau jenjang pencarian, lalu coba lagi."
        }
        icon={<Search size={20} />}
        title={noPrograms ? "Belum ada program studi." : "Program studi tidak ditemukan."}
      />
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
