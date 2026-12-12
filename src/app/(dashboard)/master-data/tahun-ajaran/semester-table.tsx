"use client";

import type { SemesterDto, UUID } from "@/modules/master-data";
import {
  MasterDataStatus,
  MasterDataTable,
  masterDataSmallButton,
  masterDataSmallDangerButton,
  masterDataTableCell,
  masterDataTableHeadCell,
  masterDataTableRow,
} from "../master-data-patterns";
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
    <MasterDataTable label="Daftar semester">
      <thead>
        <tr>
          <th className={masterDataTableHeadCell} scope="col">
            Tahun ajaran
          </th>
          <th className={masterDataTableHeadCell} scope="col">
            Semester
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
        {semesters.map((semester) => {
          const label = semesterLabel(semester);
          const pending = pendingSemesterId === semester.id;

          return (
            <tr className={masterDataTableRow} key={semester.id}>
              <th className={`${masterDataTableCell} font-bold text-navy`} scope="row">
                {semester.startYear}/{semester.endYear}
              </th>
              <td className={masterDataTableCell}>{semester.term}</td>
              <td className={masterDataTableCell}>
                <MasterDataStatus tone={semester.active ? "active" : "inactive"}>
                  {semester.active ? "Aktif" : "Nonaktif"}
                </MasterDataStatus>
              </td>
              <td className={masterDataTableCell}>
                <div className="flex flex-wrap justify-end gap-1.5">
                  <button
                    aria-busy={pending}
                    aria-label={`${semester.active ? "Nonaktifkan" : "Aktifkan"} ${label}`}
                    className={masterDataSmallButton}
                    disabled={pendingSemesterId !== null}
                    onClick={() => onActivate(semester)}
                    type="button"
                  >
                    {semester.active ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                  <button
                    aria-label={`Ubah ${label}`}
                    className={masterDataSmallButton}
                    disabled={pendingSemesterId !== null}
                    onClick={() => onEdit(semester)}
                    type="button"
                  >
                    Ubah
                  </button>
                  <button
                    aria-label={`Hapus ${label}`}
                    className={masterDataSmallDangerButton}
                    disabled={pendingSemesterId !== null}
                    onClick={() => onRemove(semester)}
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
