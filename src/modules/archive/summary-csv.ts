import type { ArchiveStatus, ArchiveSummaryRow } from "./types";

const csvHeaders = [
  "Semester",
  "Program Studi",
  "Kelas",
  "Status DHK",
  "Status DHUN",
  "Kelengkapan",
] as const;

const directFormulaPrefixes = new Set(["=", "+", "-", "@", "\t", "\r", "\n"]);
const formulaTriggerPrefixes = new Set(["=", "+", "-", "@"]);

function formatArchiveStatusLabel(status: ArchiveStatus): string {
  return status === "sudah_unggah" ? "Sudah Unggah" : "Menunggu";
}

function formatArchiveCompletenessPercent(
  completedKinds: ArchiveSummaryRow["completedKinds"],
): string {
  return `${completedKinds * 50}%`;
}

function isWhitespaceOrControl(character: string): boolean {
  const code = character.charCodeAt(0);

  return code <= 0x20 || (code >= 0x7f && code <= 0x9f) || character.trim() === "";
}

function protectSpreadsheetText(value: string): string {
  const firstCharacter = value[0];

  if (firstCharacter === undefined) return value;

  if (directFormulaPrefixes.has(firstCharacter)) {
    return `'${value}`;
  }

  for (const character of value) {
    if (isWhitespaceOrControl(character)) continue;

    return formulaTriggerPrefixes.has(character) ? `'${value}` : value;
  }

  return value;
}

function escapeCsvCell(value: string): string {
  if (!/[",\r\n]/.test(value)) {
    return value;
  }

  return `"${value.replaceAll('"', '""')}"`;
}

function formatCsvCell(value: string): string {
  return escapeCsvCell(protectSpreadsheetText(value));
}

export function formatArchiveSummaryCsv(rows: ArchiveSummaryRow[]): string {
  const lines: string[] = [csvHeaders.map(formatCsvCell).join(",")];

  for (const row of rows) {
    const semesterLabel = `${row.semester.term} ${row.semester.startYear}/${row.semester.endYear}`;

    const cells = [
      semesterLabel,
      row.program.name,
      row.className,
      formatArchiveStatusLabel(row.dhk),
      formatArchiveStatusLabel(row.dhun),
      formatArchiveCompletenessPercent(row.completedKinds),
    ];

    lines.push(cells.map(formatCsvCell).join(","));
  }

  return `${lines.join("\n")}\n`;
}
