"use client";

import type { UUID } from "@/modules/classes";
import type { FilledGradeFormDocumentModel } from "@/modules/operational-documents";
import type { ApiError } from "@/modules/shared";
import { DocumentExportControls } from "../documents/document-export-controls";
import {
  DocumentAlert,
  DocumentPreviewPanel,
  type DocumentScreenError,
} from "../documents/document-screen-parts";
import { FilledGradeFormPreview } from "./filled-grade-form-preview";

export type FilledGradeFormSectionProps = {
  classId: UUID;
  model: FilledGradeFormDocumentModel | null;
  previewError: DocumentScreenError | null;
  actionError: DocumentScreenError | null;
  hasDownloadRetry: boolean;
  isRetrying: boolean;
  canRetryPreview: boolean;
  onClearError: () => void;
  onPrintRefresh: () => Promise<boolean>;
  onDownloadError: (error: ApiError, retry: () => void) => void;
  onRetry: () => void;
};

function FilledGradeFormBody({
  model,
  actionError,
  fallbackError,
  isRetrying,
  retryAction,
  fallbackRetryAction,
}: {
  model: FilledGradeFormDocumentModel | null;
  actionError: DocumentScreenError | null;
  fallbackError: DocumentScreenError;
  isRetrying: boolean;
  retryAction?: () => void;
  fallbackRetryAction?: () => void;
}): React.JSX.Element {
  if (!model) {
    return (
      <DocumentAlert error={fallbackError} isRetrying={isRetrying} onRetry={fallbackRetryAction} />
    );
  }

  return (
    <>
      {actionError ? (
        <DocumentAlert error={actionError} isRetrying={isRetrying} onRetry={retryAction} />
      ) : null}
      <FilledGradeFormPreview model={model} />
    </>
  );
}

export function FilledGradeFormSection({
  classId,
  model,
  previewError,
  actionError,
  hasDownloadRetry,
  isRetrying,
  canRetryPreview,
  onClearError,
  onPrintRefresh,
  onDownloadError,
  onRetry,
}: FilledGradeFormSectionProps): React.JSX.Element {
  const fallbackError = previewError ?? {
    code: "INTERNAL_ERROR",
    message: "Pratinjau Formulir Nilai Terisi belum dapat dimuat. Coba lagi.",
  };

  const retryAction = canRetryPreview || hasDownloadRetry ? onRetry : undefined;
  const fallbackRetryAction = canRetryPreview ? onRetry : undefined;

  return (
    <DocumentPreviewPanel
      controls={
        <DocumentExportControls
          disabled={!model || isRetrying}
          onBeforePrint={onPrintRefresh}
          onClearError={onClearError}
          onDownloadError={onDownloadError}
          onDownloadSuccess={onClearError}
          request={{ classId, kind: "filled-grade-form" }}
        />
      }
      description="Pratinjau mengikuti kelas yang sedang dibuka. Simpan perubahan nilai sebelum mencetak atau mengunduh."
      headingId="filled-grade-form-preview-heading"
      title="Pratinjau Formulir Nilai Terisi"
    >
      <p className="rounded-[9px] border border-[#d9e8f2] bg-[#f3f9fc] px-[13px] py-[11px] text-[10px] leading-[1.5] text-[#315c78]">
        Pratinjau mengikuti kelas yang sedang dibuka dan nilai pada tabel. Simpan perubahan nilai
        sebelum mencetak atau mengunduh.
      </p>
      <FilledGradeFormBody
        actionError={actionError}
        fallbackError={fallbackError}
        fallbackRetryAction={fallbackRetryAction}
        isRetrying={isRetrying}
        model={model}
        retryAction={retryAction}
      />
    </DocumentPreviewPanel>
  );
}
