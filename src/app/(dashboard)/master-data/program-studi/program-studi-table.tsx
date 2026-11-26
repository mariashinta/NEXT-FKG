import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import { Eye, Pencil, Trash2 } from "lucide-react";
import { useMemo } from "react";
import type { ProgramDto } from "@/modules/master-data";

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
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap font-semibold text-slate-900">{getValue()}</span>
      ),
    }),
    columnHelper.accessor("name", {
      header: "Nama program studi",
      cell: ({ getValue }) => <span className="block min-w-0 break-words">{getValue()}</span>,
    }),
    columnHelper.accessor("level", {
      header: "Jenjang",
      cell: ({ getValue }) => (
        <span className="inline-flex rounded-full border border-teal-100 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
          {getValue()}
        </span>
      ),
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
          <div className="flex justify-end gap-1">
            <button
              aria-label={"Lihat " + program.code}
              className="grid size-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              onClick={() => onDetails(program)}
              title="Lihat rincian"
              type="button"
            >
              <Eye aria-hidden="true" size={17} />
            </button>
            <button
              aria-label={"Ubah " + program.code}
              className="grid size-9 place-items-center rounded-lg text-slate-500 transition hover:bg-teal-50 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              onClick={() => onEdit(program)}
              title="Ubah program studi"
              type="button"
            >
              <Pencil aria-hidden="true" size={17} />
            </button>
            <button
              aria-label={"Hapus " + program.code}
              className="grid size-9 place-items-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
              onClick={() => onRemove(program)}
              title="Hapus program studi"
              type="button"
            >
              <Trash2 aria-hidden="true" size={17} />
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
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] border-collapse text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th
                  className={
                    header.column.id === "defaultCapacity" || header.column.id === "actions"
                      ? "px-5 py-3.5 text-right"
                      : "px-5 py-3.5"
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
        <tbody className="divide-y divide-slate-100">
          {table.getRowModel().rows.map((row) => (
            <tr className="transition-colors hover:bg-slate-50/80" key={row.id}>
              {row.getAllCells().map((cell) => (
                <td
                  className={
                    cell.column.id === "defaultCapacity"
                      ? "whitespace-nowrap px-5 py-4 text-right text-slate-700"
                      : cell.column.id === "actions"
                        ? "px-5 py-4"
                        : "px-5 py-4 text-slate-700"
                  }
                  key={cell.id}
                >
                  <table.FlexRender cell={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
