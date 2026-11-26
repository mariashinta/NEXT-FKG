import type { ImportIssue, ImportReport } from "./types";

export function buildImportReport(
  inserted: number,
  ...issueGroups: readonly (readonly ImportIssue[])[]
): ImportReport {
  const issues = issueGroups.flat().sort((first, second) => first.row - second.row);

  return {
    inserted,
    failed: new Set(issues.map((issue) => issue.row)).size,
    issues,
  };
}
