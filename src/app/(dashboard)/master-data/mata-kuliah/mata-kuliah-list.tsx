import { Search } from "lucide-react";
import type { CourseDto, ProgramDto } from "@/modules/master-data";
import {
  MasterDataEmptyState,
  MasterDataNotice,
  MasterDataTable,
  masterDataSmallButton,
  masterDataSmallDangerButton,
  masterDataTableCell,
  masterDataTableHeadCell,
  masterDataTableRow,
} from "../master-data-patterns";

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
    <MasterDataEmptyState
      description={
        filtered
          ? "Ubah pencarian atau Program Studi yang dipilih."
          : "Tambahkan mata kuliah untuk mulai mengelola data master."
      }
      icon={<Search size={20} />}
      title={filtered ? "Mata kuliah tidak ditemukan." : "Belum ada mata kuliah."}
    />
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
      <div className="p-3">
        <MasterDataNotice role="alert" tone="danger">
          {loadError}
        </MasterDataNotice>
      </div>
    );
  }

  if (courses.length === 0) return <EmptyCourseList filtered={filtered} />;

  return (
    <MasterDataTable label="Daftar mata kuliah">
      <thead>
        <tr>
          <th className={masterDataTableHeadCell} scope="col">
            Kode
          </th>
          <th className={masterDataTableHeadCell} scope="col">
            Nama mata kuliah
          </th>
          <th className={masterDataTableHeadCell} scope="col">
            Program studi
          </th>
          <th className={`${masterDataTableHeadCell} text-right`} scope="col">
            Aksi
          </th>
        </tr>
      </thead>
      <tbody>
        {courses.map((course) => {
          const program = programs.find((candidate) => candidate.id === course.programId);

          return (
            <tr className={masterDataTableRow} key={course.id}>
              <th className={`${masterDataTableCell} font-bold text-navy`} scope="row">
                {course.code}
              </th>
              <td className={masterDataTableCell}>
                <span className="block min-w-[12rem] whitespace-normal break-words">
                  {course.name}
                </span>
              </td>
              <td className={masterDataTableCell}>
                {program ? (
                  <span>
                    <span className="font-semibold text-[#506477]">{program.code}</span>
                    <span className="mt-0.5 block text-[10px] leading-4 text-muted">
                      {program.name}
                    </span>
                  </span>
                ) : (
                  <span className="font-medium text-danger">Program Studi tidak ditemukan</span>
                )}
              </td>
              <td className={masterDataTableCell}>
                <div className="flex justify-end gap-1.5">
                  <button
                    aria-label={`Lihat ${course.code}`}
                    className={masterDataSmallButton}
                    onClick={() => onDetails(course)}
                    type="button"
                  >
                    Lihat
                  </button>
                  <button
                    aria-label={`Ubah ${course.code}`}
                    className={masterDataSmallButton}
                    onClick={() => onEdit(course)}
                    type="button"
                  >
                    Ubah
                  </button>
                  <button
                    aria-label={`Hapus ${course.code}`}
                    className={masterDataSmallDangerButton}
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
    </MasterDataTable>
  );
}
