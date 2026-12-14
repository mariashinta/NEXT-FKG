import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { classCreationOptionsAction, updateClassInfoAction } from "@/app/actions/classes";
import {
  getGradeSheetAction,
  saveGradeEditsAction,
  saveGradeStatusAction,
} from "@/app/actions/grades";
import { getDocumentModelAction } from "@/app/actions/operational-documents";
import type {
  FilledGradeFormDocumentModel,
  OperationalDocumentModel,
} from "@/modules/operational-documents";
import type { Result } from "@/modules/shared";
import { classesDataService } from "@/server/classes";
import { gradesDataService } from "@/server/grades";
import { requireAdministrator } from "@/server/identity";
import { courseDataService } from "@/server/master-data";
import { operationalDocumentsService } from "@/server/operational-documents";
import type { ClassInfoEditConfig } from "../../class-info-edit-button";
import type { DocumentScreenError } from "../documents/document-screen-parts";
import { GradeSheetScreen } from "./grade-sheet-screen";

type ClassGradesPageProps = {
  params: Promise<{ kelasId: string }>;
};

type InitialDocumentProps = {
  initialDocumentModel: FilledGradeFormDocumentModel | null;
  initialDocumentError: DocumentScreenError | null;
};

function loadError(message: string): React.JSX.Element {
  return (
    <main className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-8" role="alert">
      <h1 className="text-lg font-semibold text-rose-900">Lembar nilai belum dapat dimuat.</h1>
      <p className="mt-1 text-sm text-rose-800">{message}</p>
    </main>
  );
}

function isNotFoundResult(result: { ok: boolean; error?: { code: string } }): boolean {
  return !result.ok && result.error?.code === "NOT_FOUND";
}

function resolveDocumentProps(
  documentResult: Result<OperationalDocumentModel>,
): InitialDocumentProps {
  if (!documentResult.ok) {
    return {
      initialDocumentModel: null,
      initialDocumentError: {
        code: documentResult.error.code,
        message: documentResult.error.message,
      },
    };
  }

  return {
    initialDocumentModel:
      documentResult.data.kind === "filled-grade-form" ? documentResult.data : null,
    initialDocumentError: null,
  };
}

export default async function ClassGradesPage({
  params,
}: ClassGradesPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const { kelasId } = await params;
  const parsedId = z.uuid().safeParse(kelasId);

  if (!parsedId.success) notFound();

  const documentRequest = { classId: parsedId.data, kind: "filled-grade-form" as const };

  const [classResult, sheetResult, documentResult] = await Promise.all([
    classesDataService.getClassContext(identity.data, parsedId.data),
    gradesDataService.getGradeSheet(identity.data, parsedId.data),
    operationalDocumentsService.getDocumentModel(identity.data, documentRequest),
  ]);

  if ([classResult, sheetResult, documentResult].some(isNotFoundResult)) {
    notFound();
  }

  if (!classResult.ok) return loadError(classResult.error.message);

  if (!sheetResult.ok) return loadError(sheetResult.error.message);

  const optionsResult = await courseDataService.classCreationOptions(identity.data, {
    programId: classResult.data.programId,
  });

  const edit: ClassInfoEditConfig | null = optionsResult.ok
    ? {
        loadOptions: classCreationOptionsAction,
        options: optionsResult.data,
        update: updateClassInfoAction,
      }
    : null;

  const editOptionsError = optionsResult.ok ? null : optionsResult.error.message;

  const { initialDocumentModel, initialDocumentError } = resolveDocumentProps(documentResult);

  return (
    <GradeSheetScreen
      classItem={classResult.data}
      edit={edit}
      editOptionsError={editOptionsError}
      initialDocumentError={initialDocumentError}
      initialDocumentModel={initialDocumentModel}
      initialSheet={sheetResult.data}
      onDocumentRefresh={getDocumentModelAction.bind(null, documentRequest)}
      onReload={getGradeSheetAction.bind(null, parsedId.data)}
      onSave={saveGradeEditsAction.bind(null, parsedId.data)}
      onSaveStatus={saveGradeStatusAction.bind(null, parsedId.data)}
    />
  );
}
