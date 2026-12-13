"use client";

import { useEffect } from "react";
import type { EligibleStudentQuery } from "./student-roster-types";

export type FilterValues = {
  programId: string;
  cohortYear: string;
  search: string;
};

export function readCohortYear(value: string): number | undefined {
  if (value.trim() === "") return undefined;

  const cohortYear = Number(value);

  return Number.isSafeInteger(cohortYear) ? cohortYear : undefined;
}

export function useDialog(dialogRef: { current: HTMLDialogElement | null }): void {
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

export function createQuery(nextPage: number, filters: FilterValues): EligibleStudentQuery {
  const query: EligibleStudentQuery = { page: nextPage, limit: 25 };
  const selectedCohortYear = readCohortYear(filters.cohortYear);

  if (filters.programId) query.programId = filters.programId;

  if (selectedCohortYear !== undefined) query.cohortYear = selectedCohortYear;

  const search = filters.search.trim();

  if (search) query.search = search;

  return query;
}
