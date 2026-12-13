import { RotateCw, Search, SearchX, Users } from "lucide-react";
import type { ClassContext, RosterMember } from "@/modules/classes";
import {
  classCard,
  classDangerSmallButton,
  classFooter,
  classSecondaryButton,
  classTableHeadCell,
  classTableRow,
  classTableCell,
  classToolbar,
} from "../../class-patterns";

type RosterSummaryProps = {
  capacity: number | null;
  classItem: ClassContext;
  count: number;
};

function rosterProgress(count: number, capacity: number | null): number {
  if (!capacity || capacity <= 0) return 0;

  return Math.min(100, Math.round((count / capacity) * 100));
}

export function RosterSummary({
  capacity,
  classItem,
  count,
}: RosterSummaryProps): React.JSX.Element {
  const semester = `${classItem.semester.term} ${classItem.semester.startYear}/${classItem.semester.endYear}`;
  const label = capacity ? `${count} dari ${capacity} mahasiswa` : `${count} mahasiswa`;

  return (
    <section aria-label="Ringkasan peserta kelas" className={`${classCard} px-[18px] py-[13px]`}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <p className="font-heading text-[13px] font-bold tracking-[-0.2px] text-ink">{label}</p>
        <p className="text-[10px] text-muted">
          {classItem.course.name} · {semester}
        </p>
      </div>
      {capacity ? (
        <div
          aria-hidden="true"
          className="mt-2 h-[7px] overflow-hidden rounded-full bg-[#edf1f4]"
          title="Daya tampung program studi"
        >
          <span
            className="block h-full rounded-full bg-ok"
            style={{ width: `${rosterProgress(count, capacity)}%` }}
          />
        </div>
      ) : null}
    </section>
  );
}

type RosterToolbarProps = {
  onQueryChange: (value: string) => void;
  onReload: () => void;
  query: string;
};

export function RosterToolbar({
  onQueryChange,
  onReload,
  query,
}: RosterToolbarProps): React.JSX.Element {
  return (
    <div className={classToolbar} role="search">
      <label className="relative min-w-[12rem] flex-1">
        <span className="sr-only">Cari nama atau NIM</span>
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-[#9aa7b4]"
          size={15}
        />
        <input
          autoComplete="off"
          className="min-h-10 w-full rounded-lg border border-[#dce4eb] bg-white pl-8 pr-[11px] text-base text-ink outline-none transition placeholder:text-[#9aa7b4] focus:border-blue focus:ring-4 focus:ring-blue-pale"
          maxLength={120}
          onChange={(event) => onQueryChange(event.currentTarget.value)}
          placeholder="Cari nama atau NIM"
          type="search"
          value={query}
        />
      </label>
      <button className={classSecondaryButton} onClick={onReload} type="button">
        <RotateCw aria-hidden="true" size={14} />
        Muat ulang
      </button>
    </div>
  );
}

const statusLabels: Record<NonNullable<RosterMember["status"]>, string> = {
  aktif: "Aktif",
  cuti: "Cuti",
  lulus: "Lulus",
  mengundurkan_diri: "Mengundurkan diri",
};

const statusClasses: Record<NonNullable<RosterMember["status"]>, string> = {
  aktif: "bg-ok-soft text-ok",
  cuti: "bg-warn-soft text-warn",
  lulus: "bg-blue-pale text-[#2f6d99]",
  mengundurkan_diri: "bg-danger-soft text-danger",
};

function RosterStatus({ status }: { status: RosterMember["status"] }): React.JSX.Element {
  if (!status) return <span className="text-muted">-</span>;

  return (
    <span
      className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-extrabold ${statusClasses[status]}`}
    >
      <span aria-hidden="true" className="size-[5px] rounded-full bg-current" />
      {statusLabels[status]}
    </span>
  );
}

type RosterTableProps = {
  onRemove: (student: RosterMember) => void;
  students: RosterMember[];
};

function RosterTable({ onRemove, students }: RosterTableProps): React.JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[56rem] border-collapse text-left">
        <caption className="sr-only">Daftar peserta kelas</caption>
        <thead>
          <tr>
            <th className={classTableHeadCell} scope="col">
              NIM
            </th>
            <th className={classTableHeadCell} scope="col">
              Nama mahasiswa
            </th>
            <th className={classTableHeadCell} scope="col">
              Program studi
            </th>
            <th className={classTableHeadCell} scope="col">
              Angkatan
            </th>
            <th className={classTableHeadCell} scope="col">
              Status
            </th>
            <th className={`${classTableHeadCell} text-right`} scope="col">
              Aksi
            </th>
          </tr>
        </thead>
        <tbody>
          {students.map((student) => (
            <tr className={classTableRow} key={student.studentId}>
              <td className={`${classTableCell} font-bold tabular-nums text-navy`}>
                {student.nim}
              </td>
              <td className={`${classTableCell} whitespace-normal font-semibold`}>
                {student.name}
              </td>
              <td className={`${classTableCell} whitespace-normal`}>
                {student.programName ?? "-"}
              </td>
              <td className={`${classTableCell} tabular-nums`}>{student.cohortYear ?? "-"}</td>
              <td className={classTableCell}>
                <RosterStatus status={student.status} />
              </td>
              <td className={`${classTableCell} text-right`}>
                <button
                  aria-label={`Hapus ${student.name} (${student.nim}) dari kelas`}
                  className={classDangerSmallButton}
                  onClick={() => onRemove(student)}
                  type="button"
                >
                  Hapus dari kelas
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type RosterEmptyStateProps = {
  filtered: boolean;
  onClearSearch: () => void;
};

function RosterEmptyState({ filtered, onClearSearch }: RosterEmptyStateProps): React.JSX.Element {
  const Icon = filtered ? SearchX : Users;

  return (
    <div className="px-5 py-10 text-center">
      <div
        aria-hidden="true"
        className="mx-auto grid size-[42px] place-items-center rounded-[13px] bg-[#edf3f7] text-[#7890a4]"
      >
        <Icon size={20} />
      </div>
      <h2 className="mt-3 font-heading text-[13px] font-bold text-ink">
        {filtered ? "Tidak ada peserta yang cocok dengan pencarian." : "Belum ada peserta kelas."}
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-[10px] leading-5 text-muted">
        {filtered
          ? "Ubah kata kunci atau hapus pencarian untuk melihat seluruh peserta."
          : "Tambahkan peserta untuk menyimpan daftar mahasiswa kelas ini."}
      </p>
      {filtered ? (
        <button className={`${classSecondaryButton} mt-3`} onClick={onClearSearch} type="button">
          Hapus pencarian
        </button>
      ) : null}
    </div>
  );
}

export type ClassRosterPanelProps = {
  capacity: number | null;
  classItem: ClassContext;
  onQueryChange: (value: string) => void;
  onReload: () => void;
  onRemove: (student: RosterMember) => void;
  query: string;
  students: RosterMember[];
  totalCount: number;
};

export function ClassRosterPanel({
  capacity,
  classItem,
  onQueryChange,
  onReload,
  onRemove,
  query,
  students,
  totalCount,
}: ClassRosterPanelProps): React.JSX.Element {
  const filtered = query.trim() !== "";

  const footerCount = filtered
    ? `${students.length} dari ${totalCount} mahasiswa`
    : `${totalCount} mahasiswa`;

  return (
    <>
      <RosterSummary capacity={capacity} classItem={classItem} count={totalCount} />
      <RosterToolbar onQueryChange={onQueryChange} onReload={onReload} query={query} />
      <section aria-label="Daftar peserta kelas" className={classCard}>
        {students.length > 0 ? (
          <RosterTable onRemove={onRemove} students={students} />
        ) : (
          <RosterEmptyState filtered={filtered} onClearSearch={() => onQueryChange("")} />
        )}
        <footer className={classFooter}>
          <p aria-live="polite">{footerCount}</p>
        </footer>
      </section>
    </>
  );
}
