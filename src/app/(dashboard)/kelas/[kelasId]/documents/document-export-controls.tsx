"use client";

import { useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import type { DocumentRequest, DownloadFormat } from "@/modules/operational-documents";
import type { ApiError } from "@/modules/shared";
import {
  classControl,
  classFieldLabel,
  classPrimaryButton,
  classSecondaryButton,
} from "../../class-patterns";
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

const fieldWrapper = "grid min-w-0 gap-1.5";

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
    <div className={fieldWrapper}>
      <label className={classFieldLabel} htmlFor="exam-type-dhun">
        Jenis ujian
      </label>
      <select
        className={`${classControl} w-full min-w-0`}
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
    <div aria-label="Kontrol dokumen" className="min-w-0" role="group">
      <form
        action={downloadPath}
        aria-label="Unduh dokumen"
        className="grid min-w-0 grid-cols-2 gap-2.5 min-[1080px]:flex min-[1080px]:flex-wrap min-[1080px]:items-end min-[1080px]:justify-end"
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
        <div className={fieldWrapper}>
          <label className={classFieldLabel} htmlFor={`format-${kind}`}>
            Format ekspor
          </label>
          <select
            className={`${classControl} w-full min-w-0`}
            disabled={isDisabled}
            id={`format-${kind}`}
            name="format"
            onChange={(event) => setFormat(event.currentTarget.value === "xlsx" ? "xlsx" : "pdf")}
            value={format}
          >
            <option value="pdf">Dokumen PDF (.pdf)</option>
            <option value="xlsx">Berkas Excel (.xlsx)</option>
          </select>
        </div>
        <div className="col-span-2 flex flex-wrap gap-2 min-[1080px]:col-auto min-[1080px]:flex-nowrap [&>button]:flex-1 min-[1080px]:[&>button]:flex-none">
          <button
            className={classSecondaryButton}
            disabled={isDisabled}
            onClick={() => void handlePrint()}
            type="button"
          >
            Print
          </button>
          <button className={classPrimaryButton} disabled={isDisabled} type="submit">
            {isBusy ? "Memproses..." : "Unduh Dokumen"}
          </button>
        </div>
        {request.kind === "dhun" && !onExamTypeChange ? (
          <input name="examType" type="hidden" value={request.examType} />
        ) : null}
      </form>
      {localError ? (
        <p className="mt-2 text-[11px] font-medium text-danger" role="alert">
          {localError.message}
        </p>
      ) : null}
    </div>
  );
}
