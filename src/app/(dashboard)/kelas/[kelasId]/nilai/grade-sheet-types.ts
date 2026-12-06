import type { ClassContext } from "@/modules/classes";
import type {
  GradeEdit,
  GradeEdits,
  GradeSheet,
  SavedGradeCount,
  StoredGrade,
} from "@/modules/grades";
import type { Result } from "@/modules/shared";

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

export type ValidatedGradeBatch = {
  validatedRows: GradeRowDraft[];
  edits: GradeEdit[];
  hasErrors: boolean;
};

export type GradeSheetScreenProps = {
  classItem: ClassContext;
  initialSheet: GradeSheet;
  onSave?: GradeSaveHandler;
  onReload?: GradeReloadHandler;
};
