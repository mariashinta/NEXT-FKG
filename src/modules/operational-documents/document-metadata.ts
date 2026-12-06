import type { AssignedLecturer } from "@/modules/classes";
import type { DocumentContext, DownloadFormat, OperationalDocumentModel } from "./types";

export const DHK_INSTITUTION_TITLE = "FAKULTAS KEDOKTERAN GIGI — PROGRAM PASCASARJANA & SPESIALIS";

export const DHK_SYSTEM_SUBTITLE = "SISTEM INFORMASI OPERASIONAL AKADEMIK";

export const DHK_DOCUMENT_TITLE = "DOKUMEN: DAFTAR HADIR KULIAH (DHK)";

export const XLSX_CONTENT_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const PDF_CONTENT_TYPE = "application/pdf";

export function sanitizeFileNameToken(value: string): string {
  return (
    value
      .normalize("NFKD")
      .replace(/\p{Diacritic}/gu, "")
      .trim()
      .replace(/[^A-Za-z0-9._-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "") || "document"
  );
}

export function buildDocumentFileName(
  model: OperationalDocumentModel,
  format: DownloadFormat,
): string {
  const documentType =
    model.kind === "dhun" ? `DHUN-${model.examType.toUpperCase()}` : model.kind.toUpperCase();

  const tokens = [
    documentType,
    model.context.name,
    model.context.course.name,
    `${model.context.semester.term}-${model.context.semester.startYear}`,
  ];

  return `${tokens.map(sanitizeFileNameToken).join("_")}.${format}`;
}

export function formatSemesterLabel(context: DocumentContext): string {
  return `${context.semester.term} ${context.semester.startYear}/${context.semester.endYear}`;
}

export function formatCourseLabel(context: DocumentContext): string {
  return `${context.course.code} - ${context.course.name}`;
}

export function formatPjmkSummary(context: DocumentContext): string {
  if (!context.pjmk) return "Belum ditetapkan";

  return `${context.pjmk.lecturer.name} (${context.pjmk.lecturer.department})`;
}

export function formatLecturersSummary(context: DocumentContext): string {
  if (context.lecturers.length === 0) return "Belum ditetapkan";

  return context.lecturers.map((assignment) => assignment.lecturer.name).join(", ");
}

export function formatSignatureName(lecturer: AssignedLecturer | null): string {
  if (!lecturer) return "( .................................................. )";

  return `( ${lecturer.lecturer.name} )`;
}

export function formatSignatureNip(lecturer: AssignedLecturer | null): string {
  if (!lecturer) return "NIP: ...............................................";

  return `NIP: ${lecturer.lecturer.nip}`;
}
