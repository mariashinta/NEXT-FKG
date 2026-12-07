"use client";

import type { UUID } from "@/modules/classes";
import type { FilledGradeFormDocumentModel } from "@/modules/operational-documents";
import type { ApiError } from "@/modules/shared";
import { DocumentExportControls } from "../documents/document-export-controls";
import { DocumentAlert, type DocumentScreenError } from "../documents/document-screen-parts";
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
    <section
      aria-labelledby="filled-grade-form-preview-heading"
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
            Dokumen kelas
          </p>
          <h2
            className="mt-1 text-xl font-bold text-slate-950"
            id="filled-grade-form-preview-heading"
          >
            Pratinjau Formulir Nilai Terisi
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pratinjau mengikuti kelas yang sedang dibuka. Simpan perubahan nilai sebelum mencetak
            atau mengunduh.
          </p>
        </div>
        <DocumentExportControls
          disabled={!model || isRetrying}
          onBeforePrint={onPrintRefresh}
          onClearError={onClearError}
          onDownloadError={onDownloadError}
          onDownloadSuccess={onClearError}
          request={{ classId, kind: "filled-grade-form" }}
        />
      </div>

      <FilledGradeFormBody
        actionError={actionError}
        fallbackError={fallbackError}
        fallbackRetryAction={fallbackRetryAction}
        isRetrying={isRetrying}
        model={model}
        retryAction={retryAction}
      />
    </section>
  );
}
