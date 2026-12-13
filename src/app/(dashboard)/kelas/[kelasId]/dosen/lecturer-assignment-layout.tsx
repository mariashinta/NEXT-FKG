import type { ClassContext } from "@/modules/classes";
import { ClassDetailHero } from "../../class-detail-hero";
import { ClassDetailTabs } from "../../class-detail-tabs";
import type { ClassInfoEditConfig } from "../../class-info-edit-button";
import { ClassInfoEditButton } from "../../class-info-edit-button";
import { ClassPageHeader, classCard, classNotice, classPrimaryButton } from "../../class-patterns";

export function AssignmentPageChrome({
  classItem,
  edit,
}: {
  classItem: ClassContext;
  edit?: ClassInfoEditConfig | null;
}): React.JSX.Element {
  return (
    <>
      <ClassPageHeader
        description="Tetapkan satu PJMK dan tim dosen pengampu. Dosen pengampu otomatis bertindak sebagai dosen penguji."
        eyebrow={`Kelas / ${classItem.name}`}
        title="Penugasan Dosen"
      />
      <ClassDetailHero
        action={edit ? <ClassInfoEditButton classItem={classItem} config={edit} /> : undefined}
        classItem={classItem}
      />
      <ClassDetailTabs activeTab="lecturers" classId={classItem.id} />
      <div className={classNotice}>
        <span aria-hidden="true" className="mt-1.5 size-[6px] shrink-0 rounded-full bg-ok" />
        <p>
          Batas 1 PJMK per kelas. Dosen pengampu bertindak sekaligus sebagai penguji pada ujian
          akhir semester.
        </p>
      </div>
    </>
  );
}

const assignmentAlertClass =
  "rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] font-medium leading-[1.5] text-danger";

export function AssignmentAlerts({
  actionError,
  isDialogOpen,
  lecturersError,
}: {
  actionError: string;
  isDialogOpen: boolean;
  lecturersError?: string;
}): React.JSX.Element {
  return (
    <>
      {lecturersError ? (
        <p className={assignmentAlertClass} role="alert">
          Daftar dosen aktif belum dapat dimuat. {lecturersError}
        </p>
      ) : null}
      {actionError && !isDialogOpen ? (
        <p className={assignmentAlertClass} role="alert">
          {actionError}
        </p>
      ) : null}
    </>
  );
}

type AssignmentSummaryProps = {
  canSave: boolean;
  disabled: boolean;
  isSaving: boolean;
  lecturerCount: number;
  pjmkCount: number;
  onSave: () => void;
};

export function AssignmentSummary({
  canSave,
  disabled,
  isSaving,
  lecturerCount,
  pjmkCount,
  onSave,
}: AssignmentSummaryProps): React.JSX.Element {
  return (
    <section aria-labelledby="assignment-summary-heading" className={`${classCard} p-[18px]`}>
      <h2
        className="font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
        id="assignment-summary-heading"
      >
        Ringkasan penugasan kelas
      </h2>
      <dl className="mt-2 grid text-[10px]">
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-2 border-b border-[#edf1f4] py-2">
          <dt className="text-muted">Dosen PJMK</dt>
          <dd className="font-bold text-ink">{pjmkCount} dosen</dd>
        </div>
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-2 border-b border-[#edf1f4] py-2">
          <dt className="text-muted">Dosen Pengampu (sekaligus Penguji)</dt>
          <dd className="font-bold text-ink">{lecturerCount} dosen</dd>
        </div>
      </dl>
      <div className="mt-4 flex justify-end">
        <button
          className={classPrimaryButton}
          disabled={!canSave || disabled || isSaving}
          onClick={onSave}
          type="button"
        >
          {isSaving ? "Menyimpan penugasan..." : "Simpan penugasan"}
        </button>
      </div>
    </section>
  );
}
