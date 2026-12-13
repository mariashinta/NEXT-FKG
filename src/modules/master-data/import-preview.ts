import type { ImportIssue, ImportPreview, ImportPreviewRow } from "./types";

export type ImportPreviewSourceRow = {
  row: number;
  identifier: string;
  name: string;
  department: string | null;
};

function collectReasons(map: Map<number, string[]>, issues: ImportIssue[]): void {
  for (const issue of issues) {
    const reasons = map.get(issue.row) ?? [];

    if (!reasons.includes(issue.message)) reasons.push(issue.message);

    map.set(issue.row, reasons);
  }
}

export function buildImportPreview(
  sourceRows: ImportPreviewSourceRow[],
  validationIssues: ImportIssue[],
  duplicates: ImportIssue[],
  failures: ImportIssue[],
): ImportPreview {
  const failedReasons = new Map<number, string[]>();
  const skippedReasons = new Map<number, string[]>();

  collectReasons(failedReasons, failures);
  collectReasons(failedReasons, validationIssues);
  collectReasons(skippedReasons, duplicates);

  const rows: ImportPreviewRow[] = sourceRows.map((source) => {
    const failed = failedReasons.get(source.row);
    const skipped = skippedReasons.get(source.row);

    if (failed) {
      return { ...source, outcome: "failed", reason: failed.join(" ") };
    }

    if (skipped) {
      return { ...source, outcome: "skipped", reason: skipped.join(" ") };
    }

    return { ...source, outcome: "valid", reason: null };
  });

  return {
    valid: rows.filter((row) => row.outcome === "valid").length,
    skipped: rows.filter((row) => row.outcome === "skipped").length,
    invalid: rows.filter((row) => row.outcome === "failed").length,
    rows,
  };
}
