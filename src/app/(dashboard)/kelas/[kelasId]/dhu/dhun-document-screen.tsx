"use client";

import Link from "next/link";
import type { UUID } from "@/modules/classes";
import type {
  DocumentContext,
  DocumentRequest,
  OperationalDocumentModel,
} from "@/modules/operational-documents";
import type { Result } from "@/modules/shared";
import { ClassDetailTabs } from "../../class-detail-tabs";
import { DocumentExportControls } from "../documents/document-export-controls";
import {
  DocumentAlert,
  DocumentClassContextHeader,
  type DocumentScreenError,
} from "../documents/document-screen-parts";
import { DhunPreview } from "./dhun-preview";
import { type DhunDocumentModel, useDhunDocumentState } from "./use-dhun-document-state";

export type DhunDocumentScreenProps = {
  classId: UUID;
  initialContext?: DocumentContext | null;
  initialError?: DocumentScreenError | null;
  initialExamType?: "uas" | "uts";
  initialModel: DhunDocumentModel | null;
  onRefresh?: (request: DocumentRequest) => Promise<Result<OperationalDocumentModel>>;
};

function DhunPreviewBody({
  model,
  actionError,
  fallbackError,
  isRetrying,
  retryAction,
  fallbackRetryAction,
}: {
  model: DhunDocumentModel | null;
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
      <DhunPreview model={model} />
    </>
  );
}

function DhunPageHeader({ context }: { context: DocumentContext | null }): React.JSX.Element {
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-slate-600">
        <Link className="font-semibold text-teal-800 hover:underline" href="/kelas">
          Kelas
        </Link>
        <span aria-hidden="true" className="px-2">
          /
        </span>
        <span>Daftar Hadir Ujian dan Nilai</span>
      </nav>

      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
          Manajemen Kelas / Dokumen
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">
          Daftar Hadir Ujian dan Nilai
        </h1>
      </header>

      {context ? <DocumentClassContextHeader context={context} /> : null}
    </>
  );
}

export function DhunDocumentScreen({
  classId,
  initialContext = null,
  initialError = null,
  initialExamType = "uas",
  initialModel,
  onRefresh,
}: DhunDocumentScreenProps): React.JSX.Element {
  const {
    model,
    context,
    examType,
    previewError,
    actionError,
    hasDownloadRetry,
    isRetrying,
    isSelectingExamType,
    clearErrors,
    selectExamType,
    refreshBeforePrint,
    handleDownloadError,
    handleRetry,
  } = useDhunDocumentState({
    classId,
    initialContext,
    initialError,
    initialExamType,
    initialModel,
    onRefresh,
  });

  const request: DocumentRequest = { classId, kind: "dhun", examType };

  const fallbackError = previewError ?? {
    code: "INTERNAL_ERROR",
    message: "Pratinjau Daftar Hadir Ujian dan Nilai belum dapat dimuat. Coba lagi.",
  };

  const retryAction = onRefresh || hasDownloadRetry ? () => void handleRetry() : undefined;

  return (
    <main className="space-y-6">
      <DhunPageHeader context={context} />

      <ClassDetailTabs activeTab="dhu" classId={classId} />

      <section
        aria-labelledby="dhun-preview-heading"
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
              Dokumen kelas
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-950" id="dhun-preview-heading">
              Pratinjau Daftar Hadir Ujian dan Nilai
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Pratinjau mengikuti kelas yang sedang dibuka.
            </p>
          </div>
          <DocumentExportControls
            disabled={!model || isRetrying || isSelectingExamType}
            onBeforePrint={refreshBeforePrint}
            onClearError={clearErrors}
            onDownloadError={handleDownloadError}
            onDownloadSuccess={clearErrors}
            onExamTypeChange={selectExamType}
            request={request}
          />
        </div>

        <DhunPreviewBody
          actionError={actionError}
          fallbackError={fallbackError}
          fallbackRetryAction={onRefresh ? () => void handleRetry() : undefined}
          isRetrying={isRetrying}
          model={model}
          retryAction={retryAction}
        />
      </section>
    </main>
  );
}
