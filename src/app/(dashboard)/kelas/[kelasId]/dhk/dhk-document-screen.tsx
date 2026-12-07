"use client";

import Link from "next/link";
import type { UUID } from "@/modules/classes";
import type { DocumentRequest, OperationalDocumentModel } from "@/modules/operational-documents";
import type { Result } from "@/modules/shared";
import { ClassDetailTabs } from "../../class-detail-tabs";
import { DocumentExportControls } from "../documents/document-export-controls";
import {
  DocumentAlert,
  DocumentClassContextHeader,
  type DocumentScreenError,
} from "../documents/document-screen-parts";
import { DhkPreview } from "./dhk-preview";
import { type DhkDocumentModel, useDhkDocumentState } from "./use-dhk-document-state";

export type DhkDocumentScreenProps = {
  classId: UUID;
  initialError?: DocumentScreenError | null;
  initialModel: DhkDocumentModel | null;
  onRefresh?: () => Promise<Result<OperationalDocumentModel>>;
};

export function DhkDocumentScreen({
  classId,
  initialError = null,
  initialModel,
  onRefresh,
}: DhkDocumentScreenProps): React.JSX.Element {
  const {
    model,
    previewError,
    actionError,
    hasDownloadRetry,
    isRetrying,
    clearErrors,
    refreshModel,
    handleDownloadError,
    handleRetry,
  } = useDhkDocumentState({ initialError, initialModel, onRefresh });

  const request: DocumentRequest = { classId, kind: "dhk" };

  const fallbackError = previewError ?? {
    code: "INTERNAL_ERROR",
    message: "Pratinjau Daftar Hadir Kuliah belum dapat dimuat. Coba lagi.",
  };

  const retryAction = onRefresh || hasDownloadRetry ? () => void handleRetry() : undefined;

  return (
    <main className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-600">
        <Link className="font-semibold text-teal-800 hover:underline" href="/kelas">
          Kelas
        </Link>
        <span aria-hidden="true" className="px-2">
          /
        </span>
        <span>Daftar Hadir Kuliah</span>
      </nav>

      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
          Manajemen Kelas / Dokumen
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">Daftar Hadir Kuliah</h1>
      </header>

      {model ? <DocumentClassContextHeader context={model.context} /> : null}

      <ClassDetailTabs activeTab="dhk" classId={classId} />

      <section
        aria-label="Pratinjau Daftar Hadir Kuliah"
        aria-labelledby="dhk-preview-heading"
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
              Dokumen kelas
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-950" id="dhk-preview-heading">
              Pratinjau Daftar Hadir Kuliah
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Pratinjau mengikuti kelas yang sedang dibuka.
            </p>
          </div>
          <DocumentExportControls
            disabled={!model || isRetrying}
            onBeforePrint={() => refreshModel(model ? "print" : "preview")}
            onClearError={clearErrors}
            onDownloadError={handleDownloadError}
            onDownloadSuccess={clearErrors}
            request={request}
          />
        </div>

        {model ? (
          <>
            {actionError ? (
              <DocumentAlert error={actionError} isRetrying={isRetrying} onRetry={retryAction} />
            ) : null}
            <DhkPreview model={model} />
          </>
        ) : (
          <DocumentAlert
            error={fallbackError}
            isRetrying={isRetrying}
            onRetry={onRefresh ? () => void handleRetry() : undefined}
          />
        )}
      </section>
    </main>
  );
}
