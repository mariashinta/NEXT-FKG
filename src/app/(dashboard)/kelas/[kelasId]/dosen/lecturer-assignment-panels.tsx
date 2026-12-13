import { Plus } from "lucide-react";
import type { AssignedLecturer } from "@/modules/classes";
import type { LecturerDto } from "@/modules/master-data";
import {
  classCard,
  classControl,
  classDangerSmallButton,
  classNoticeSuccess,
  classPrimarySmallButton,
} from "../../class-patterns";

function CurrentPjmk({ assignment }: { assignment: AssignedLecturer }): React.JSX.Element {
  const { lecturer } = assignment;

  return (
    <div className={`${classNoticeSuccess} mt-3`}>
      <div className="min-w-0">
        <p className="text-[11px] font-bold text-ink">{lecturer.name}</p>
        <p className="mt-0.5 break-words">
          NIP {lecturer.nip} · {lecturer.department}
        </p>
        <p className="mt-1">
          PJMK bertindak sebagai penanggung jawab utama nilai dan dokumen DHK/DHUN.
        </p>
      </div>
    </div>
  );
}

export function PjmkPanel({
  departments,
  disabled,
  eligibleLecturers,
  pjmk,
  pjmkDepartment,
  selectedPjmkId,
  setPjmkDepartment,
  setSelectedPjmkId,
  visiblePjmk,
}: {
  departments: string[];
  disabled: boolean;
  eligibleLecturers: LecturerDto[];
  pjmk: AssignedLecturer | null;
  pjmkDepartment: string;
  selectedPjmkId: string;
  setPjmkDepartment: (department: string) => void;
  setSelectedPjmkId: (lecturerId: string) => void;
  visiblePjmk: LecturerDto[];
}): React.JSX.Element {
  const currentPjmkIsAvailable = eligibleLecturers.some(({ id }) => id === pjmk?.lecturer.id);

  return (
    <section aria-labelledby="pjmk-heading" className={`${classCard} p-[18px]`}>
      <header className="mb-[15px] flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            className="font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
            id="pjmk-heading"
          >
            Penanggung Jawab Mata Kuliah (PJMK)
          </h2>
          <p className="mt-1 text-[10px] text-muted">Maksimal satu dosen penanggung jawab</p>
        </div>
        <span className="inline-flex items-center gap-[5px] whitespace-nowrap rounded-full bg-blue-pale px-2 py-1 text-[9px] font-extrabold text-[#2f6d99] before:size-[5px] before:rounded-full before:bg-current before:content-['']">
          {selectedPjmkId || pjmk ? "1 dari 1" : "0 dari 1"}
        </span>
      </header>

      <div className="grid gap-3">
        <label className="grid gap-1.5">
          <span className="text-[10px] font-bold text-[#506174]">Filter departemen PJMK</span>
          <select
            className={`${classControl} w-full`}
            disabled={disabled}
            onChange={(event) => setPjmkDepartment(event.currentTarget.value)}
            value={pjmkDepartment}
          >
            <option value="">Semua departemen</option>
            {departments.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1.5">
          <span className="text-[10px] font-bold text-[#506174]">Pilih dosen PJMK</span>
          <select
            className={`${classControl} w-full`}
            disabled={disabled}
            onChange={(event) => setSelectedPjmkId(event.currentTarget.value)}
            value={selectedPjmkId}
          >
            <option value="">Pilih satu dosen</option>
            {!currentPjmkIsAvailable && pjmk ? (
              <option value={pjmk.lecturer.id}>
                {pjmk.lecturer.name} — {pjmk.lecturer.department} (ditugaskan saat ini)
              </option>
            ) : null}
            {visiblePjmk.map((lecturer) => (
              <option key={lecturer.id} value={lecturer.id}>
                {lecturer.name} — {lecturer.department}
              </option>
            ))}
          </select>
        </label>
      </div>

      {pjmk ? (
        <CurrentPjmk assignment={pjmk} />
      ) : (
        <p className="mt-3 rounded-[9px] border border-line bg-[#f7fafc] px-[13px] py-[11px] text-[10px] text-muted">
          Belum ada PJMK. Simpan satu dosen untuk menetapkan penanggung jawab mata kuliah.
        </p>
      )}
    </section>
  );
}

export function LecturerPanel({
  lecturers,
  onAdd,
  onRemove,
  addDisabled,
  removeDisabled,
}: {
  lecturers: AssignedLecturer[];
  onAdd: () => void;
  onRemove: (assignmentId: string) => void;
  addDisabled: boolean;
  removeDisabled: boolean;
}): React.JSX.Element {
  return (
    <section aria-labelledby="lecturers-heading" className={`${classCard} p-[18px]`}>
      <header className="mb-[15px] flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            className="font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
            id="lecturers-heading"
          >
            Dosen Pengampu
          </h2>
          <p className="mt-1 text-[10px] text-muted">Dosen pengampu = Dosen penguji</p>
        </div>
        <button
          className={classPrimarySmallButton}
          disabled={addDisabled}
          onClick={onAdd}
          type="button"
        >
          <Plus aria-hidden="true" size={13} />
          Tambah pengampu
        </button>
      </header>

      {lecturers.length > 0 ? (
        <ul aria-label="Daftar Dosen Pengampu" className="divide-y divide-[#edf1f4]">
          {lecturers.map(({ assignmentId, lecturer }) => (
            <li
              key={assignmentId}
              className="flex flex-wrap items-center justify-between gap-3 py-[11px]"
            >
              <p className="min-w-0 break-words text-[11px] font-bold leading-4 text-ink">
                {lecturer.name}
                <span className="mt-0.5 block text-[10px] font-normal leading-4 text-muted">
                  NIP {lecturer.nip} · {lecturer.department}
                </span>
              </p>
              <button
                aria-label={`Hapus ${lecturer.name} dari penugasan`}
                className={classDangerSmallButton}
                disabled={removeDisabled}
                onClick={() => onRemove(assignmentId)}
                type="button"
              >
                Hapus
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-[9px] border border-line bg-[#f7fafc] px-[13px] py-[11px] text-[10px] text-muted">
          Belum ada dosen pengampu. Tambahkan pengampu untuk membentuk tim penguji.
        </p>
      )}

      <p className="mt-3 text-[10px] leading-[1.5] text-muted">
        Dosen pengampu otomatis bertindak sebagai dosen penguji.
      </p>
    </section>
  );
}
