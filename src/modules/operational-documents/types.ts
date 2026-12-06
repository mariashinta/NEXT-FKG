import type { z } from "zod";
import type { Administrator } from "@/modules/identity";
import type { ClassContext, ClassDocumentSnapshotReader, RosterMember } from "@/modules/classes";
import type { GradeSheet, LetterGrade } from "@/modules/grades";
import type { UUID } from "@/modules/master-data";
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

export type DhunDocumentModel = Extract<OperationalDocumentModel, { kind: "dhun" }>;

export type FilledGradeFormDocumentModel = Extract<
  OperationalDocumentModel,
  { kind: "filled-grade-form" }
>;

export type GradedDocumentSnapshot = {
  context: ClassContext;
  gradeSheet: GradeSheet;
};

export type GradedDocumentSnapshotReader = {
  getGradedDocumentSnapshot(
    actor: Administrator,
    classId: UUID,
  ): Promise<Result<GradedDocumentSnapshot>>;
};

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
  gradedSnapshots?: GradedDocumentSnapshotReader;
};
