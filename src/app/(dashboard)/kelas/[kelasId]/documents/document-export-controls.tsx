"use client";

import type { DocumentRequest, DownloadFormat } from "@/modules/operational-documents";
import type { ApiError } from "@/modules/shared";
import { useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { buildDocumentDownloadUrl, fetchDocumentDownload } from "./document-export-helpers";

export type DocumentExportControlsProps = {
  disabled: boolean;
  request: DocumentRequest;
  onBeforePrint?: () => Promise<boolean>;
  onDownloadError?: (error: ApiError, retry: () => void) => void;
  onDownloadSuccess?: () => void;
  onClearError?: () => void;
  onExamTypeChange?: (examType: "uas" | "uts") => void;
};

function ExamTypeSelect({
  disabled,
  examType,
  onChange,
}: {
  disabled: boolean;
  examType: "uas" | "uts";
  onChange: (examType: "uas" | "uts") => void;
}): React.JSX.Element {
  return (
    <div className="grid min-w-0 gap-2 sm:w-64 sm:shrink-0">
      <label className="text-sm font-semibold text-slate-800" htmlFor="exam-type-dhun">
        Jenis ujian
      </label>
      <select
        className="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
        disabled={disabled}
        id="exam-type-dhun"
        name="examType"
        onChange={(event) => onChange(event.currentTarget.value === "uts" ? "uts" : "uas")}
        value={examType}
      >
        <option value="uas">Ujian Akhir Semester (UAS)</option>
        <option value="uts">Ujian Tengah Semester (UTS)</option>
      </select>
    </div>
  );
}

export function DocumentExportControls({
  disabled,
  request,
  onBeforePrint,
  onDownloadError,
  onDownloadSuccess,
  onClearError,
  onExamTypeChange,
}: DocumentExportControlsProps): React.JSX.Element {
  const [format, setFormat] = useState<DownloadFormat>("pdf");
  const [isBusy, setIsBusy] = useState(false);
  const [localError, setLocalError] = useState<ApiError | null>(null);
  const { classId, kind } = request;
  const downloadPath = `/api/classes/${classId}/documents/${kind}`;
  const isDisabled = disabled || isBusy;

  async function handlePrint(): Promise<void> {
    if (isDisabled) return;

    onClearError?.();
    setLocalError(null);

    if (!onBeforePrint) {
      window.print();

      return;
    }

    setIsBusy(true);
    let shouldPrint = false;

    try {
      shouldPrint = await onBeforePrint();
    } finally {
      flushSync(() => setIsBusy(false));
    }

    if (shouldPrint) window.print();
  }

  async function runDownload(selectedFormat: DownloadFormat): Promise<void> {
    onClearError?.();
    setLocalError(null);
    setIsBusy(true);

    try {
      const downloadUrl = buildDocumentDownloadUrl(request, selectedFormat);
      const result = await fetchDocumentDownload(downloadUrl, `${kind}.${selectedFormat}`);

      if (result.ok) {
        onDownloadSuccess?.();

        return;
      }

      if (onDownloadError) {
        onDownloadError(result.error, () => void runDownload(selectedFormat));
      } else {
        setLocalError(result.error);
      }
    } finally {
      setIsBusy(false);
    }
  }

  function handleDownloadSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    if (isDisabled) return;

    void runDownload(format);
  }

  return (
    <div
      aria-label="Kontrol dokumen"
      className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
      role="group"
    >
      <form
        action={downloadPath}
        aria-label="Unduh dokumen"
        className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
        method="get"
        onSubmit={handleDownloadSubmit}
      >
        {request.kind === "dhun" && onExamTypeChange ? (
          <ExamTypeSelect
            disabled={isDisabled}
            examType={request.examType}
            onChange={onExamTypeChange}
          />
        ) : null}
        <div className="grid min-w-0 gap-2 sm:w-44 sm:shrink-0">
          <label className="text-sm font-semibold text-slate-800" htmlFor={`format-${kind}`}>
            Format ekspor
          </label>
          <select
            className="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
            disabled={isDisabled}
            id={`format-${kind}`}
            name="format"
            onChange={(event) => setFormat(event.currentTarget.value === "xlsx" ? "xlsx" : "pdf")}
            value={format}
          >
            <option value="pdf">PDF (.pdf)</option>
            <option value="xlsx">Excel (.xlsx)</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isDisabled}
            onClick={() => void handlePrint()}
            type="button"
          >
            Print
          </button>
          <button
            className="min-h-11 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isDisabled}
            type="submit"
          >
            Unduh Dokumen
          </button>
        </div>
        {request.kind === "dhun" && !onExamTypeChange ? (
          <input name="examType" type="hidden" value={request.examType} />
        ) : null}
      </form>
      {localError ? (
        <p className="text-sm font-medium text-rose-700" role="alert">
          {localError.message}
        </p>
      ) : null}
    </div>
  );
}
