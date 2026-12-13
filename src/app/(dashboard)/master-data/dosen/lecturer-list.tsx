"use client";

import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useMemo } from "react";
import type { LecturerDto } from "@/modules/master-data";
import {
  MasterDataEmptyState,
  MasterDataStatus,
  MasterDataTable,
  masterDataFooter,
  masterDataPageButton,
  masterDataSmallButton,
  masterDataSmallDangerButton,
  masterDataTableCell,
  masterDataTableHeadCell,
  masterDataTableRow,
} from "../master-data-patterns";

type LecturerListProps = {
  currentPage: number;
  filtered: boolean;
  totalCount: number;
  visibleLecturers: LecturerDto[];
  pageCount: number;
  onPreviousPage: () => void;
  onNextPage: () => void;
  onEdit: (lecturer: LecturerDto) => void;
  onDelete: (lecturer: LecturerDto) => void;
};

const pageSize = 10;
const lecturerTableFeatures = tableFeatures({});
const columnHelper = createColumnHelper<typeof lecturerTableFeatures, LecturerDto>();

function createLecturerColumns({
  onEdit,
  onDelete,
}: Pick<LecturerListProps, "onEdit" | "onDelete">) {
  return columnHelper.columns([
    columnHelper.accessor("nip", {
      header: "NIP",
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap font-bold text-navy">{getValue()}</span>
      ),
    }),
    columnHelper.accessor("name", {
      header: "Nama dosen",
      cell: ({ getValue }) => (
        <span className="block min-w-[13rem] whitespace-normal break-words font-semibold">
          {getValue()}
        </span>
      ),
    }),
    columnHelper.accessor("department", { header: "Departemen" }),
    columnHelper.accessor("active", {
      header: "Status",
      cell: ({ getValue }) => (
        <MasterDataStatus tone={getValue() ? "active" : "inactive"}>
          {getValue() ? "Aktif" : "Tidak aktif"}
        </MasterDataStatus>
      ),
    }),
    columnHelper.display({
      id: "actions",
      header: "Aksi",
      cell: ({ row }) => {
        const lecturer = row.original;

        return (
          <div className="flex justify-end gap-1.5">
            <button
              aria-label={`Ubah ${lecturer.nip}`}
              className={masterDataSmallButton}
              onClick={() => onEdit(lecturer)}
              type="button"
            >
              Ubah
            </button>
            <button
              aria-label={`Hapus ${lecturer.nip}`}
              className={masterDataSmallDangerButton}
              onClick={() => onDelete(lecturer)}
              type="button"
            >
              Hapus
            </button>
          </div>
        );
      },
    }),
  ]);
}

export function LecturerList({
  currentPage,
  filtered,
  totalCount,
  visibleLecturers,
  pageCount,
  onPreviousPage,
  onNextPage,
  onEdit,
  onDelete,
}: LecturerListProps): React.JSX.Element {
  const columns = useMemo(() => createLecturerColumns({ onEdit, onDelete }), [onDelete, onEdit]);
  const table = useTable({ columns, data: visibleLecturers, features: lecturerTableFeatures });

  return (
    <section
      aria-label="Daftar dosen"
      className="overflow-hidden rounded-card border border-line bg-surface shadow-card"
    >
      {totalCount === 0 ? (
        <MasterDataEmptyState
          description={
            filtered
              ? "Ubah kata kunci atau filter departemen, lalu coba lagi."
              : "Tambahkan dosen untuk mengisi daftar ini."
          }
          icon={<Search size={20} />}
          title={filtered ? "Dosen tidak ditemukan." : "Belum ada data dosen."}
        />
      ) : (
        <MasterDataTable label="Daftar dosen">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th
                    className={
                      header.column.id === "actions"
                        ? `${masterDataTableHeadCell} text-right`
                        : masterDataTableHeadCell
                    }
                    key={header.id}
                    scope="col"
                  >
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr className={masterDataTableRow} key={row.id}>
                {row.getAllCells().map((cell) => (
                  <td
                    className={
                      cell.column.id === "actions"
                        ? `${masterDataTableCell} whitespace-nowrap text-right`
                        : masterDataTableCell
                    }
                    key={cell.id}
                  >
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </MasterDataTable>
      )}

      {totalCount > 0 ? (
        <footer className={masterDataFooter}>
          <p aria-live="polite">
            Menampilkan {(currentPage - 1) * pageSize + 1}–
            {Math.min(currentPage * pageSize, totalCount)} dari {totalCount} dosen
          </p>
          <div className="flex items-center gap-2">
            <span className="tabular-nums">
              Halaman {currentPage} dari {pageCount}
            </span>
            <button
              aria-label="Halaman sebelumnya"
              className={masterDataPageButton}
              disabled={currentPage <= 1}
              onClick={onPreviousPage}
              type="button"
            >
              <ChevronLeft aria-hidden="true" size={15} />
            </button>
            <button
              aria-label="Halaman berikutnya"
              className={masterDataPageButton}
              disabled={currentPage >= pageCount}
              onClick={onNextPage}
              type="button"
            >
              <ChevronRight aria-hidden="true" size={15} />
            </button>
          </div>
        </footer>
      ) : null}
    </section>
  );
}
