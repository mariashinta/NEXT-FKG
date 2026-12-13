"use client";

import { Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  MasterDataNotice,
  masterDataCard,
  masterDataSecondaryButton,
} from "./master-data-patterns";
import type { ImportProblem, ImportScreenCopy } from "./master-data-import-support";

type MasterDataImportUploadPanelProps = {
  copy: ImportScreenCopy;
  file: File | null;
  isBusy: boolean;
  isPreviewing: boolean;
  problem: ImportProblem | null;
  onFileSelect: (file: File | null) => void;
};

export function MasterDataImportUploadPanel({
  copy,
  file,
  isBusy,
  isPreviewing,
  problem,
  onFileSelect,
}: MasterDataImportUploadPanelProps): React.JSX.Element {
  const [isDragging, setIsDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const titleId = "master-data-import-upload-title";

  function handleFileChange(event: ChangeEvent<HTMLInputElement>): void {
    onFileSelect(event.currentTarget.files?.item(0) ?? null);
    event.currentTarget.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    setIsDragging(false);

    if (isBusy) return;

    onFileSelect(event.dataTransfer.files.item(0));
  }

  return (
    <section aria-labelledby={titleId} className={`${masterDataCard} p-[18px]`}>
      <div className="mb-3">
        <h2 className="font-heading text-sm font-bold tracking-[-0.2px] text-ink" id={titleId}>
          Unggah berkas
        </h2>
        <p className="mt-1 text-[11px] leading-4 text-[#506174]">CSV atau XLSX, maksimal 5 MB.</p>
      </div>

      <div
        className={`rounded-xl border border-dashed p-6 text-center transition ${
          isDragging ? "border-blue bg-blue-pale" : "border-[#b7c9d7] bg-[#fafcfd]"
        }`}
        onDragEnter={() => setIsDragging(true)}
        onDragLeave={() => setIsDragging(false)}
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
      >
        <input
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          aria-label={copy.fileLabel}
          className="sr-only"
          disabled={isBusy}
          onChange={handleFileChange}
          ref={fileInput}
          tabIndex={-1}
          type="file"
        />
        <span
          aria-hidden="true"
          className="mx-auto mb-[9px] grid size-[38px] place-items-center rounded-[11px] bg-blue-pale text-blue"
        >
          <Upload size={18} />
        </span>
        <h3 className="font-heading text-xs font-bold text-ink">{copy.dropzonePrompt}</h3>
        <p className="mt-1 mb-[11px] text-[11px] leading-4 text-[#506174]">{copy.dropzoneHint}</p>
        <button
          className={`${masterDataSecondaryButton} min-h-10`}
          disabled={isBusy}
          onClick={() => fileInput.current?.click()}
          type="button"
        >
          Pilih berkas
        </button>
        {file ? (
          <p className="mt-[9px] break-all text-[11px] font-bold text-ok">{file.name}</p>
        ) : null}
      </div>

      {problem ? (
        <div className="mt-3">
          <MasterDataNotice role="alert" tone="danger">
            <p className="font-semibold">{problem.message}</p>
            <p>{problem.guidance}</p>
          </MasterDataNotice>
        </div>
      ) : null}

      {isPreviewing ? (
        <p className="mt-3 text-[11px] font-semibold text-blue" role="status">
          Memeriksa berkas {copy.label.toLowerCase()}...
        </p>
      ) : null}
    </section>
  );
}
