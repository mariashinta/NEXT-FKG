"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import type { DocumentRequest, OperationalDocumentModel } from "@/modules/operational-documents";
import type { ApiError, Result } from "@/modules/shared";
import { isEmptyOrMissingDocumentError, type DocumentScreenError } from "./document-screen-parts";

type FailedSource = "preview" | "print" | "download";

export type RefreshOptions = {
  isStale?: () => boolean;
  showErrorInBannerWhenModelPresent?: boolean;
};

function initialFailedSource<TModel extends OperationalDocumentModel>(
  initialModel: TModel | null,
  initialError: DocumentScreenError | null,
): FailedSource | null {
  if (initialModel !== null || !initialError) return null;

  return isEmptyOrMissingDocumentError(initialError.code) ? null : "preview";
}

function propsMatchSynced<TModel extends OperationalDocumentModel>(
  synced: {
    model: TModel | null;
    errorCode: string | null;
    errorMessage: string | null;
  },
  initialModel: TModel | null,
  initialError: DocumentScreenError | null,
): boolean {
  return (
    synced.model === initialModel &&
    synced.errorCode === (initialError?.code ?? null) &&
    synced.errorMessage === (initialError?.message ?? null)
  );
}

async function fetchDocumentSnapshot(
  onRefresh: (request: DocumentRequest) => Promise<Result<OperationalDocumentModel>>,
  request: DocumentRequest,
  unavailableMessage: string,
): Promise<Result<OperationalDocumentModel>> {
  try {
    return await onRefresh(request);
  } catch {
    return {
      ok: false,
      error: { code: "DEPENDENCY_UNAVAILABLE", message: unavailableMessage },
    };
  }
}

export function useDocumentScreenState<TModel extends OperationalDocumentModel>({
  kind,
  initialError,
  initialModel,
  refreshUnavailableMessage,
  onRefresh,
  onModelRefreshed,
}: {
  kind: TModel["kind"];
  initialError: DocumentScreenError | null;
  initialModel: TModel | null;
  refreshUnavailableMessage: string;
  onRefresh?: (request: DocumentRequest) => Promise<Result<OperationalDocumentModel>>;
  onModelRefreshed?: (model: TModel) => void;
}) {
  const [syncedProps, setSyncedProps] = useState({
    model: initialModel,
    errorCode: initialError?.code ?? null,
    errorMessage: initialError?.message ?? null,
  });

  const [model, setModel] = useState<TModel | null>(initialModel);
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

  function applyRefreshFailure(
    error: DocumentScreenError,
    source: "preview" | "print",
    showInActionBanner: boolean,
  ): false {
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

    if (source === "preview" && !showInActionBanner) {
      setPreviewError(error);
      setFailedSource("preview");

      return false;
    }

    setActionError(error);
    setRetryDownload(null);
    setFailedSource(source);

    return false;
  }

  function applyRefreshSuccess(refreshed: TModel): true {
    flushSync(() => {
      setModel(refreshed);
      setPreviewError(null);
      setActionError(null);
      setRetryDownload(null);
      setFailedSource(null);
    });
    onModelRefreshed?.(refreshed);

    return true;
  }

  async function refreshModel(
    source: "preview" | "print",
    request: DocumentRequest,
    options?: RefreshOptions,
  ): Promise<boolean> {
    if (!onRefresh) return true;

    const showInBanner = Boolean(options?.showErrorInBannerWhenModelPresent && model !== null);
    const result = await fetchDocumentSnapshot(onRefresh, request, refreshUnavailableMessage);

    if (options?.isStale?.()) return false;

    if (!result.ok) return applyRefreshFailure(result.error, source, showInBanner);

    if (result.data.kind !== kind) {
      return applyRefreshFailure(
        { code: "INTERNAL_ERROR", message: "Model dokumen tidak sesuai." },
        source,
        showInBanner,
      );
    }

    // SAFETY: `result.data.kind === kind` narrows `OperationalDocumentModel` to the matching `TModel` variant.
    return applyRefreshSuccess(result.data as TModel);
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

  async function handleRetry(getRequest: () => DocumentRequest): Promise<void> {
    if (isRetrying) return;

    if (failedSource === "download" && retryDownload) {
      retryDownload.run();

      return;
    }

    setIsRetrying(true);

    try {
      if (failedSource === "print") {
        const refreshed = await refreshModel("print", getRequest());

        if (refreshed) window.print();

        return;
      }

      await refreshModel("preview", getRequest(), { showErrorInBannerWhenModelPresent: true });
    } finally {
      setIsRetrying(false);
    }
  }

  return {
    model,
    setModel,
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
