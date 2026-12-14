import { Search } from "lucide-react";
import type { ProgramDto } from "@/modules/master-data";
import { MasterDataEmptyState, MasterDataNotice } from "../master-data-patterns";
import { ProgramStudiTable } from "./program-studi-table";

type ProgramStudiListStateProps = {
  filtered: boolean;
  loadError: string | null;
  visiblePrograms: ProgramDto[];
  onDetails: (program: ProgramDto) => void;
  onEdit: (program: ProgramDto) => void;
  onRemove: (program: ProgramDto) => void;
};

export function ProgramStudiListState({
  filtered,
  loadError,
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
    return (
      <MasterDataEmptyState
        description={
          filtered
            ? "Ubah kata kunci atau jenjang pencarian, lalu coba lagi."
            : "Tambahkan program studi untuk mulai mengelola data master."
        }
        icon={<Search size={20} />}
        title={filtered ? "Program studi tidak ditemukan." : "Belum ada program studi."}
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
