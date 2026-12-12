import { Search } from "lucide-react";
import type { ProgramDto, StudentDto } from "@/modules/master-data";
import {
  MasterDataEmptyState,
  MasterDataStatus,
  MasterDataTable,
  masterDataSmallButton,
  masterDataSmallDangerButton,
  masterDataTableCell,
  masterDataTableHeadCell,
  masterDataTableRow,
} from "../master-data-patterns";
import { studentStatusMeta } from "./mahasiswa-status";

function EmptyStudentList({ filtered }: { filtered: boolean }): React.JSX.Element {
  return (
    <MasterDataEmptyState
      description={
        filtered
          ? "Ubah kata kunci, program studi, atau status, lalu coba lagi."
          : "Tambahkan mahasiswa untuk mulai mengelola data master."
      }
      icon={<Search size={20} />}
      title={filtered ? "Mahasiswa tidak ditemukan." : "Belum ada mahasiswa."}
    />
  );
}

export function MahasiswaList({
  students,
  programs,
  filtered,
  onEdit,
  onRemove,
}: {
  students: StudentDto[];
  programs: ProgramDto[];
  filtered: boolean;
  onEdit: (student: StudentDto) => void;
  onRemove: (student: StudentDto) => void;
}): React.JSX.Element {
  if (students.length === 0) return <EmptyStudentList filtered={filtered} />;

  return (
    <MasterDataTable label="Daftar mahasiswa">
      <thead>
        <tr>
          <th className={masterDataTableHeadCell} scope="col">
            NIM
          </th>
          <th className={masterDataTableHeadCell} scope="col">
            Nama mahasiswa
          </th>
          <th className={masterDataTableHeadCell} scope="col">
            Angkatan
          </th>
          <th className={masterDataTableHeadCell} scope="col">
            Program studi
          </th>
          <th className={masterDataTableHeadCell} scope="col">
            Status
          </th>
          <th className={`${masterDataTableHeadCell} text-right`} scope="col">
            Aksi
          </th>
        </tr>
      </thead>
      <tbody>
        {students.map((student) => {
          const program = programs.find((candidate) => candidate.id === student.programId);
          const status = studentStatusMeta(student.status);

          return (
            <tr className={masterDataTableRow} key={student.id}>
              <th
                className={`${masterDataTableCell} whitespace-nowrap font-bold text-navy`}
                scope="row"
              >
                {student.nim}
              </th>
              <td className={`${masterDataTableCell} min-w-[11rem] whitespace-normal`}>
                {student.name}
              </td>
              <td className={`${masterDataTableCell} tabular-nums`}>{student.cohortYear}</td>
              <td className={`${masterDataTableCell} min-w-[11rem] whitespace-normal`}>
                {program ? (
                  program.name
                ) : (
                  <span className="font-bold text-danger">Program studi tidak ditemukan</span>
                )}
              </td>
              <td className={masterDataTableCell}>
                <MasterDataStatus tone={status.tone}>{status.label}</MasterDataStatus>
              </td>
              <td className={`${masterDataTableCell} text-right`}>
                <div className="flex justify-end gap-1.5">
                  <button
                    aria-label={`Ubah ${student.nim}`}
                    className={masterDataSmallButton}
                    onClick={() => onEdit(student)}
                    type="button"
                  >
                    Ubah
                  </button>
                  <button
                    aria-label={`Hapus ${student.nim}`}
                    className={masterDataSmallDangerButton}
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
    </MasterDataTable>
  );
}
