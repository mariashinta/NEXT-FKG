import type { z } from "zod";
import type { Administrator } from "@/modules/identity";
import type { ClassContext, ClassDocumentSnapshotReader, RosterMember } from "@/modules/classes";
import type { LetterGrade } from "@/modules/grades";
import type { Download, Result } from "@/modules/shared";
import type { documentRequestSchema } from "./schemas";

export type DocumentRequest = z.infer<typeof documentRequestSchema>;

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

export type DhkDocumentModel = Extract<OperationalDocumentModel, { kind: "dhk" }>;

export type OperationalDocumentsRepository = {
  getDocumentModel(request: DocumentRequest): OperationalDocumentModel;
  renderDownload(
    request: DocumentRequest,
    format: DownloadFormat,
    model: OperationalDocumentModel,
  ): Promise<Download>;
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

export type OperationalDocumentsDependencies = {
  repository: OperationalDocumentsRepository;
  classSnapshots: ClassDocumentSnapshotReader;
};
