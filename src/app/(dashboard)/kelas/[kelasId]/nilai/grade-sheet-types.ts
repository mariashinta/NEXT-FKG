import type { ClassContext } from "@/modules/classes";
import type {
  GradeEdit,
  GradeEdits,
  GradeSheet,
  SavedGradeCount,
  StoredGrade,
} from "@/modules/grades";
import type {
  FilledGradeFormDocumentModel,
  OperationalDocumentModel,
} from "@/modules/operational-documents";
import type { Result } from "@/modules/shared";
import type { ClassInfoEditConfig } from "../../class-info-edit-button";
import type { DocumentScreenError } from "../documents/document-screen-parts";

export type GradeInputMethod = "angka" | "huruf";

export type GradeRowDraft = {
  studentId: string;
  nim: string;
  name: string;
  savedGrade: StoredGrade | null;
  draftMethod: GradeInputMethod | null;
  numericText: string;
  letterValue: string;
  errorMessage: string | null;
};

export type GradeSaveHandler = (input: GradeEdits) => Promise<Result<SavedGradeCount>>;

export type GradeReloadHandler = () => Promise<Result<GradeSheet>>;

export type DocumentRefreshHandler = () => Promise<Result<OperationalDocumentModel>>;

export type ValidatedGradeBatch = {
  validatedRows: GradeRowDraft[];
  edits: GradeEdit[];
  hasErrors: boolean;
};

export type GradeSheetScreenProps = {
  classItem: ClassContext;
  edit?: ClassInfoEditConfig | null;
  editOptionsError?: string | null;
  initialSheet: GradeSheet;
  initialDocumentModel?: FilledGradeFormDocumentModel | null;
  initialDocumentError?: DocumentScreenError | null;
  onSave?: GradeSaveHandler;
  onReload?: GradeReloadHandler;
  onDocumentRefresh?: DocumentRefreshHandler;
};
