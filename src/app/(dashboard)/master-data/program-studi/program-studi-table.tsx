import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import { useMemo } from "react";
import type { ProgramDto } from "@/modules/master-data";
import {
  MasterDataTable,
  masterDataSmallButton,
  masterDataSmallDangerButton,
  masterDataTableCell,
  masterDataTableHeadCell,
  masterDataTableRow,
} from "../master-data-patterns";

type ProgramStudiTableProps = {
  programs: ProgramDto[];
  onDetails: (program: ProgramDto) => void;
  onEdit: (program: ProgramDto) => void;
  onRemove: (program: ProgramDto) => void;
};

const programTableFeatures = tableFeatures({});
const columnHelper = createColumnHelper<typeof programTableFeatures, ProgramDto>();

function createProgramColumns({
  onDetails,
  onEdit,
  onRemove,
}: Pick<ProgramStudiTableProps, "onDetails" | "onEdit" | "onRemove">) {
  return columnHelper.columns([
    columnHelper.accessor("code", {
      header: "Kode",
      cell: ({ getValue }) => <span className="font-bold text-navy">{getValue()}</span>,
    }),
    columnHelper.accessor("name", {
      header: "Nama program studi",
      cell: ({ getValue }) => (
        <span className="block min-w-[12rem] whitespace-normal break-words">{getValue()}</span>
      ),
    }),
    columnHelper.accessor("level", {
      header: "Jenjang",
      cell: ({ getValue }) => <span className="font-semibold text-[#506477]">{getValue()}</span>,
    }),
    columnHelper.accessor("defaultCapacity", {
      header: "Kapasitas",
      cell: ({ getValue }) => <span className="tabular-nums">{getValue()}</span>,
    }),
    columnHelper.display({
      id: "actions",
      header: "Aksi",
      cell: ({ row }) => {
        const program = row.original;

        return (
          <div className="flex justify-end gap-1.5">
            <button
              aria-label={"Lihat " + program.code}
              className={masterDataSmallButton}
              onClick={() => onDetails(program)}
              type="button"
            >
              Lihat
            </button>
            <button
              aria-label={"Ubah " + program.code}
              className={masterDataSmallButton}
              onClick={() => onEdit(program)}
              type="button"
            >
              Ubah
            </button>
            <button
              aria-label={"Hapus " + program.code}
              className={masterDataSmallDangerButton}
              onClick={() => onRemove(program)}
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

export function ProgramStudiTable({
  programs,
  onDetails,
  onEdit,
  onRemove,
}: ProgramStudiTableProps): React.JSX.Element {
  const columns = useMemo(
    () => createProgramColumns({ onDetails, onEdit, onRemove }),
    [onDetails, onEdit, onRemove],
  );

  const table = useTable({ columns, data: programs, features: programTableFeatures });

  return (
    <MasterDataTable label="Daftar program studi">
      <thead>
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {group.headers.map((header) => (
              <th
                className={
                  header.column.id === "defaultCapacity" || header.column.id === "actions"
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
                  cell.column.id === "defaultCapacity"
                    ? `${masterDataTableCell} text-right tabular-nums`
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
  );
}
