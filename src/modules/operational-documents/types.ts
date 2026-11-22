import type { Administrator } from "@/modules/identity";
import type { ClassContext, RosterMember } from "@/modules/classes";
import type { LetterGrade } from "@/modules/grades";
import type { Download, Result } from "@/modules/shared";
import type { UUID } from "@/modules/master-data";

export type DocumentRequest =
  | { classId: UUID; kind: "dhk" }
  | { classId: UUID; kind: "dhun"; examType: "uas" | "uts" }
  | { classId: UUID; kind: "filled-grade-form" };

export type DownloadFormat = "pdf" | "xlsx";

export type DocumentGrade = { numericGrade: number | null; letterGrade: LetterGrade | null };

export type DocumentStudent = RosterMember & DocumentGrade;

export type DocumentContext = Pick<
  ClassContext,
  "id" | "name" | "cohortYear" | "semester" | "course" | "program" | "pjmk" | "lecturers"
>;

export type OperationalDocumentModel =
  | { context: DocumentContext; kind: "dhk"; students: RosterMember[]; meetingCount: 16 }
  | { context: DocumentContext; kind: "dhun"; examType: "uas" | "uts"; students: DocumentStudent[] }
  | { context: DocumentContext; kind: "filled-grade-form"; students: DocumentStudent[] };

export type OperationalDocumentsRepository = {
  getDocumentModel(request: DocumentRequest): OperationalDocumentModel;
  renderDownload(request: DocumentRequest, format: DownloadFormat): Promise<Download>;
};

export type OperationalDocumentsService = {
  getDocumentModel(
    actor: Administrator,
    request: DocumentRequest,
  ): Promise<Result<OperationalDocumentModel>>;
  renderDownload(
    actor: Administrator,
    request: DocumentRequest,
    format: DownloadFormat,
  ): Promise<Result<Download>>;
};
