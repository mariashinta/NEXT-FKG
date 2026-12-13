import type { ArchiveStatusFilter, ArchiveSummaryRow, ArchiveViewFilters } from "./types";

const statusMatchers: Record<ArchiveStatusFilter, (row: ArchiveSummaryRow) => boolean> = {
  complete: (row) => row.completedKinds === 2,
  incomplete: (row) => row.completedKinds < 2,
  uploaded: (row) => row.completedKinds > 0,
  "dhk-uploaded": (row) => row.dhk === "sudah_unggah",
  "dhk-pending": (row) => row.dhk === "menunggu",
  "dhun-uploaded": (row) => row.dhun === "sudah_unggah",
  "dhun-pending": (row) => row.dhun === "menunggu",
};

function matchesSearch(row: ArchiveSummaryRow, term: string): boolean {
  if (term.length === 0) return true;

  return [row.className, row.course.name, row.course.code].some((value) =>
    value.toLocaleLowerCase("id").includes(term),
  );
}

/** Apply the toolbar search and status view filters to archive summary rows. */
export function filterArchiveSummaryRows(
  rows: ArchiveSummaryRow[],
  view: ArchiveViewFilters,
): ArchiveSummaryRow[] {
  const term = view.search?.trim().toLocaleLowerCase("id") ?? "";
  const matchesStatus = view.status ? statusMatchers[view.status] : null;

  return rows.filter(
    (row) => (matchesStatus === null || matchesStatus(row)) && matchesSearch(row, term),
  );
}
