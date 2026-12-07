"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import type { OperationalDocumentModel } from "@/modules/operational-documents";
import type { ApiError, Result } from "@/modules/shared";
import {
  isEmptyOrMissingDocumentError,
  type DocumentScreenError,
} from "../documents/document-screen-parts";

export type DhkDocumentModel = Extract<OperationalDocumentModel, { kind: "dhk" }>;

type FailedSource = "preview" | "print" | "download";

function initialFailedSource(
  initialModel: DhkDocumentModel | null,
  initialError: DocumentScreenError | null,
): FailedSource | null {
  if (initialModel !== null || !initialError) return null;

  return isEmptyOrMissingDocumentError(initialError.code) ? null : "preview";
}

function propsMatchSynced(
  synced: {
    model: DhkDocumentModel | null;
    errorCode: string | null;
    errorMessage: string | null;
  },
  initialModel: DhkDocumentModel | null,
  initialError: DocumentScreenError | null,
): boolean {
  return (
    synced.model === initialModel &&
    synced.errorCode === (initialError?.code ?? null) &&
    synced.errorMessage === (initialError?.message ?? null)
  );
}

export function useDhkDocumentState({
  initialError,
  initialModel,
  onRefresh,
}: {
  initialError: DocumentScreenError | null;
  initialModel: DhkDocumentModel | null;
  onRefresh?: () => Promise<Result<OperationalDocumentModel>>;
}) {
  const [syncedProps, setSyncedProps] = useState({
    model: initialModel,
    errorCode: initialError?.code ?? null,
    errorMessage: initialError?.message ?? null,
  });

  const [model, setModel] = useState<DhkDocumentModel | null>(initialModel);
  const [previewError, setPreviewError] = useState<DocumentScreenError | null>(initialError);
  const [actionError, setActionError] = useState<DocumentScreenError | null>(null);

  const [failedSource, setFailedSource] = useState<FailedSource | null>(() =>
    initialFailedSource(initialModel, initialError),
  );

  const [retryDownload, setRetryDownload] = useState<{ run: () => void } | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);

  if (!propsMatchSynced(syncedProps, initialModel, initialError)) {
    setSyncedProps({
      model: initialModel,
      errorCode: initialError?.code ?? null,
      errorMessage: initialError?.message ?? null,
    });
    setModel(initialModel);
    setPreviewError(initialError);
    setActionError(null);
    setRetryDownload(null);
    setFailedSource(initialFailedSource(initialModel, initialError));
  }

  function clearErrors(): void {
    setActionError(null);
    setRetryDownload(null);
    setFailedSource(null);
  }

  function applyRefreshFailure(error: DocumentScreenError, source: "preview" | "print"): false {
    if (isEmptyOrMissingDocumentError(error.code)) {
      flushSync(() => {
        setModel(null);
        setPreviewError(error);
        setActionError(null);
        setRetryDownload(null);
        setFailedSource(null);
      });

      return false;
    }

    if (source === "preview") {
      setPreviewError(error);
      setFailedSource("preview");

      return false;
    }

    setActionError(error);
    setRetryDownload(null);
    setFailedSource("print");

    return false;
  }

  async function refreshModel(source: "preview" | "print"): Promise<boolean> {
    if (!onRefresh) return true;

    let result: Result<OperationalDocumentModel>;

    try {
      result = await onRefresh();
    } catch {
      return applyRefreshFailure(
        {
          code: "DEPENDENCY_UNAVAILABLE",
          message: "Pratinjau Daftar Hadir Kuliah belum dapat disegarkan. Coba lagi.",
        },
        source,
      );
    }

    if (!result.ok) return applyRefreshFailure(result.error, source);

    if (result.data.kind !== "dhk") {
      return applyRefreshFailure(
        { code: "INTERNAL_ERROR", message: "Model dokumen tidak sesuai." },
        source,
      );
    }

    const refreshed = result.data;

    flushSync(() => {
      setModel(refreshed);
      setPreviewError(null);
      setActionError(null);
      setRetryDownload(null);
      setFailedSource(null);
    });

    return true;
  }

  function handleDownloadError(error: ApiError, retry: () => void): void {
    if (isEmptyOrMissingDocumentError(error.code)) {
      setModel(null);
      setPreviewError({ code: error.code, message: error.message });
      clearErrors();

      return;
    }

    setActionError({ code: error.code, message: error.message });
    setRetryDownload({ run: retry });
    setFailedSource("download");
  }

  async function handleRetry(): Promise<void> {
    if (isRetrying) return;

    if (failedSource === "download" && retryDownload) {
      retryDownload.run();

      return;
    }

    setIsRetrying(true);

    try {
      if (failedSource === "print") {
        const refreshed = await refreshModel("print");

        if (refreshed) window.print();

        return;
      }

      await refreshModel("preview");
    } finally {
      setIsRetrying(false);
    }
  }

  return {
    model,
    previewError,
    actionError,
    hasDownloadRetry: Boolean(retryDownload),
    isRetrying,
    clearErrors,
    refreshModel,
    handleDownloadError,
    handleRetry,
  };
}
