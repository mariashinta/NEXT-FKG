import type { ArchiveCompleteness, ArchiveStatus, ArchiveSummaryRow } from "./types";

export function toArchiveStatus(hasDocument: boolean): ArchiveStatus {
  return hasDocument ? "sudah_unggah" : "menunggu";
}

export function countCompletedKinds(dhk: ArchiveStatus, dhun: ArchiveStatus): 0 | 1 | 2 {
  if (dhk === "sudah_unggah" && dhun === "sudah_unggah") return 2;

  if (dhk === "sudah_unggah" || dhun === "sudah_unggah") return 1;

  return 0;
}

export function summarizeArchiveCompleteness(rows: ArchiveSummaryRow[]): ArchiveCompleteness {
  let dhkUploaded = 0;
  let dhunUploaded = 0;
  let completeClassCount = 0;

  for (const row of rows) {
    if (row.dhk === "sudah_unggah") dhkUploaded += 1;

    if (row.dhun === "sudah_unggah") dhunUploaded += 1;

    if (row.completedKinds === 2) completeClassCount += 1;
  }

  return {
    classCount: rows.length,
    dhkUploaded,
    dhunUploaded,
    completeClassCount,
  };
}
