import type { AssignedLecturer } from "@/modules/classes";
import type { LecturerDto } from "@/modules/master-data";

function CurrentPjmk({ assignment }: { assignment: AssignedLecturer }): React.JSX.Element {
  const { lecturer } = assignment;

  return (
    <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-4">
      <p className="break-words text-sm font-semibold leading-6 text-slate-900">
        {lecturer.name}
        <span className="font-normal text-slate-600">
          {" "}
          · NIP {lecturer.nip} · {lecturer.department}
        </span>
      </p>
      <p className="mt-2 text-xs leading-5 text-teal-900">
        PJMK bertindak sebagai penanggung jawab utama nilai dan dokumen DHK/DHUN.
      </p>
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
    <section
      aria-labelledby="pjmk-heading"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-950" id="pjmk-heading">
            Penanggung Jawab Mata Kuliah (PJMK)
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Maksimal satu dosen penanggung jawab.
          </p>
        </div>
        <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-900">
          {selectedPjmkId || pjmk ? "1 dari 1" : "0 dari 1"}
        </span>
      </div>

      <div className="grid gap-4">
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          Filter departemen PJMK
          <select
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900"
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

        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          Pilih dosen PJMK
          <select
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900"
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
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-600">
          Belum ada PJMK.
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
    <section
      aria-labelledby="lecturers-heading"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-950" id="lecturers-heading">
            Dosen Pengampu
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Dosen pengampu otomatis bertindak sebagai dosen penguji.
          </p>
        </div>
        <button
          className="min-h-11 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white transition hover:bg-teal-900 disabled:cursor-not-allowed disabled:bg-slate-300"
          disabled={addDisabled}
          onClick={onAdd}
          type="button"
        >
          Tambah Dosen Pengampu
        </button>
      </div>

      {lecturers.length > 0 ? (
        <ul
          aria-label="Daftar Dosen Pengampu"
          className="divide-y divide-slate-100 rounded-xl border border-slate-200"
        >
          {lecturers.map(({ assignmentId, lecturer }) => (
            <li
              key={assignmentId}
              className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <p className="min-w-0 break-words text-sm font-semibold text-slate-900">
                {lecturer.name}
                <span className="mt-1 block text-xs font-normal leading-5 text-slate-600">
                  NIP {lecturer.nip} · {lecturer.department}
                </span>
              </p>
              <button
                aria-label={`Hapus ${lecturer.name} dari penugasan`}
                className="min-h-11 rounded-lg border border-rose-200 px-3 text-sm font-semibold text-rose-800 transition hover:bg-rose-50"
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
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-600">
          Belum ada Dosen Pengampu.
        </p>
      )}
    </section>
  );
}
