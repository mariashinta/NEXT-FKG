"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ActiveRoster, UUID } from "@/modules/classes";
import type { ProgramDto, StudentDto } from "@/modules/master-data";
import type { Page, Result } from "@/modules/shared";
import {
  EnrollmentDialogHeader,
  EnrollmentFilterForm,
  EnrollmentSaveError,
  EligibleStudentResults,
  StudentResultsPagination,
} from "./student-enrollment-content";
import type { ClassRosterActions, EligibleStudentQuery } from "./student-roster-types";

type StudentEnrollmentDialogProps = {
  actions: ClassRosterActions;
  cohortYear: number;
  currentProgramId: UUID;
  enrolledIds: Set<UUID>;
  onAdded: (roster: ActiveRoster) => void;
  onClose: () => void;
  onStaleRoster: () => void;
  programs: ProgramDto[];
};

type FilterValues = { programId: string; cohortYear: string };

function readCohortYear(value: string): number | undefined {
  if (value.trim() === "") return undefined;

  const cohortYear = Number(value);

  return Number.isSafeInteger(cohortYear) ? cohortYear : undefined;
}

function useDialog(dialogRef: { current: HTMLDialogElement | null }): void {
  useEffect(() => {
    const dialog = dialogRef.current;
    const restoreFocusTo = document.activeElement;

    if (!dialog) return;

    dialog.showModal?.();
    dialog.setAttribute("open", "");

    return () => {
      if (dialog.open) dialog.close?.();
      dialog.removeAttribute("open");

      if (restoreFocusTo instanceof HTMLElement) restoreFocusTo.focus();
    };
  }, [dialogRef]);
}

function createQuery(nextPage: number, filters: FilterValues): EligibleStudentQuery {
  const query: EligibleStudentQuery = { page: nextPage, limit: 25 };
  const selectedCohortYear = readCohortYear(filters.cohortYear);

  if (filters.programId) query.programId = filters.programId;

  if (selectedCohortYear !== undefined) query.cohortYear = selectedCohortYear;

  return query;
}

export function StudentEnrollmentDialog({
  actions,
  cohortYear,
  currentProgramId,
  enrolledIds,
  onAdded,
  onClose,
  onStaleRoster,
  programs,
}: StudentEnrollmentDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const latestRequest = useRef(0);
  const loadEligibleStudents = actions.loadEligibleStudents;
  const [programId, setProgramId] = useState(currentProgramId);
  const [cohortYearValue, setCohortYearValue] = useState(String(cohortYear));

  const [appliedFilters, setAppliedFilters] = useState<FilterValues>({
    programId: currentProgramId,
    cohortYear: String(cohortYear),
  });

  const [page, setPage] = useState(1);
  const [requestedPage, setRequestedPage] = useState(1);
  const [eligiblePage, setEligiblePage] = useState<Page<StudentDto> | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<UUID>>(() => new Set());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<{ code: string; message: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useDialog(dialogRef);

  const loadPage = useCallback(
    async (nextPage: number, filters: FilterValues): Promise<void> => {
      setRequestedPage(nextPage);
      const requestId = latestRequest.current + 1;
      latestRequest.current = requestId;
      setIsLoading(true);
      setLoadError(null);
      setSaveError(null);
      setSelectedIds(new Set());

      let result: Result<Page<StudentDto>>;

      try {
        result = await loadEligibleStudents(createQuery(nextPage, filters));
      } catch {
        if (requestId !== latestRequest.current) return;

        setIsLoading(false);
        setEligiblePage(null);
        setLoadError("Pilihan mahasiswa belum dapat dimuat. Coba lagi.");

        return;
      }

      if (requestId !== latestRequest.current) return;

      setIsLoading(false);

      if (!result.ok) {
        setEligiblePage(null);
        setLoadError(result.error.message);

        return;
      }

      setPage(result.data.page);
      setEligiblePage(result.data);
    },
    [loadEligibleStudents],
  );

  useEffect(() => {
    const requestId = latestRequest.current + 1;
    latestRequest.current = requestId;
    let mounted = true;

    void loadEligibleStudents(
      createQuery(1, {
        programId: currentProgramId,
        cohortYear: String(cohortYear),
      }),
    )
      .then((result) => {
        if (!mounted || requestId !== latestRequest.current) return;

        setIsLoading(false);

        if (!result.ok) {
          setLoadError(result.error.message);

          return;
        }

        setPage(result.data.page);
        setEligiblePage(result.data);
      })
      .catch(() => {
        if (!mounted || requestId !== latestRequest.current) return;

        setIsLoading(false);
        setLoadError("Pilihan mahasiswa belum dapat dimuat. Coba lagi.");
      });

    return () => {
      mounted = false;
    };
  }, [cohortYear, currentProgramId, loadEligibleStudents]);

  function applyFilters(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const nextFilters = { programId, cohortYear: cohortYearValue };
    setAppliedFilters(nextFilters);
    void loadPage(1, nextFilters);
  }

  function toggleStudent(studentId: UUID, checked: boolean): void {
    setSelectedIds((current) => {
      const next = new Set(current);

      if (checked) next.add(studentId);
      else next.delete(studentId);

      return next;
    });
  }

  async function addSelectedStudents(): Promise<void> {
    if (selectedIds.size === 0) return;

    setIsSaving(true);
    setSaveError(null);
    let result: Result<ActiveRoster>;

    try {
      result = await actions.addStudents([...selectedIds]);
    } catch {
      setIsSaving(false);
      setSaveError({
        code: "INTERNAL_ERROR",
        message: "Mahasiswa belum dapat ditambahkan. Coba lagi.",
      });

      return;
    }

    setIsSaving(false);

    if (!result.ok) {
      setSaveError(result.error);

      return;
    }

    onAdded(result.data);
  }

  const pageCount = eligiblePage ? Math.ceil(eligiblePage.total / eligiblePage.limit) : 0;

  return (
    <dialog
      aria-labelledby="enrollment-title"
      aria-modal="true"
      className="fixed inset-0 m-auto max-h-[90vh] w-[min(94vw,56rem)] overflow-auto rounded-card border border-line bg-surface p-0 shadow-2xl backdrop:bg-navy-deep/45"
      onCancel={(event) => {
        event.preventDefault();

        if (!isSaving) onClose();
      }}
      ref={dialogRef}
    >
      <div className="space-y-[13px] p-[21px]">
        <EnrollmentDialogHeader isSaving={isSaving} onClose={onClose} />

        <EnrollmentFilterForm
          cohortYear={cohortYearValue}
          isDisabled={isLoading || isSaving}
          onApply={applyFilters}
          onCohortYearChange={setCohortYearValue}
          onProgramChange={setProgramId}
          programId={programId}
          programs={programs}
        />

        <EnrollmentSaveError error={saveError} onStaleRoster={onStaleRoster} />

        <section aria-label="Pilihan mahasiswa">
          <EligibleStudentResults
            eligiblePage={eligiblePage}
            enrolledIds={enrolledIds}
            isLoading={isLoading}
            isSaving={isSaving}
            loadError={loadError}
            onRetry={() => void loadPage(requestedPage, appliedFilters)}
            onToggle={toggleStudent}
            programs={programs}
            selectedIds={selectedIds}
          />
        </section>

        {eligiblePage && pageCount > 1 ? (
          <StudentResultsPagination
            isLoading={isLoading}
            onPageChange={(nextPage) => void loadPage(nextPage, appliedFilters)}
            page={page}
            pageCount={pageCount}
          />
        ) : null}

        <p className="rounded-[9px] border border-[#d9e8f2] bg-[#f3f9fc] px-[13px] py-[11px] text-[10px] leading-[1.5] text-[#315c78]">
          Gunakan filter prodi dan tahun angkatan untuk mempermudah pemilihan mahasiswa peserta.
        </p>

        <footer className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:flex-wrap sm:justify-end">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-white px-[13px] text-sm font-bold text-navy transition hover:bg-[#f7fafc] disabled:cursor-wait disabled:opacity-60"
            disabled={isSaving}
            onClick={onClose}
            type="button"
          >
            Batal
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-navy bg-navy px-[13px] text-sm font-bold text-white shadow-[0_4px_10px_rgba(24,58,92,0.14)] transition hover:border-blue hover:bg-blue disabled:cursor-wait disabled:border-navy/70 disabled:bg-navy/70"
            disabled={isSaving || isLoading || selectedIds.size === 0}
            onClick={() => void addSelectedStudents()}
            type="button"
          >
            {isSaving ? "Menyimpan..." : "Simpan pilihan"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
