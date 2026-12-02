"use client";

import Link from "next/link";
import { useState, type ChangeEvent, type DragEvent } from "react";
import type { ImportKind, ImportReport } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { MasterDataImportReport } from "./master-data-import-report";
import {
  guidanceForImportError,
  importPath,
  problemForFile,
  screenCopy,
  submitImport,
  type ImportScreenCopy,
  type ImportProblem,
} from "./master-data-import-support";

export type MasterDataImportScreenProps = {
  kind?: ImportKind;
  onImport?: (file: File) => Promise<Result<ImportReport>>;
};

type ImportTemplatePanelProps = { copy: ImportScreenCopy; kind: ImportKind };

function ImportTemplatePanel({ copy, kind }: ImportTemplatePanelProps): React.JSX.Element {
  return (
    <section
      aria-labelledby="master-data-import-template-title"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div>
        <h2
          className="text-base font-semibold text-slate-950"
          id="master-data-import-template-title"
        >
          Templat impor
        </h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Kolom wajib {copy.label.toLowerCase()}: {copy.requiredColumns}.
          {copy.optionalColumns ? ` Kolom ${copy.optionalColumns} bersifat opsional.` : null}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <a
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          download
          href={`${importPath}/${kind}/template?format=xlsx`}
        >
          Unduh templat Excel
        </a>
        <a
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          download
          href={`${importPath}/${kind}/template?format=csv`}
        >
          Unduh templat CSV
        </a>
      </div>
    </section>
  );
}

type ImportFilePanelProps = {
  copy: ImportScreenCopy;
  file: File | null;
  isFileReady: boolean;
  isImporting: boolean;
  problem: ImportProblem | null;
  onFileSelect: (file: File | null) => void;
  onImport: () => Promise<void>;
};

function ImportFilePanel({
  copy,
  file,
  isFileReady,
  isImporting,
  problem,
  onFileSelect,
  onImport,
}: ImportFilePanelProps): React.JSX.Element {
  const [isDragging, setIsDragging] = useState(false);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>): void {
    onFileSelect(event.currentTarget.files?.item(0) ?? null);
    event.currentTarget.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    setIsDragging(false);
    onFileSelect(event.dataTransfer.files.item(0));
  }

  return (
    <section
      aria-labelledby="master-data-import-file-title"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div>
        <h2 className="text-base font-semibold text-slate-950" id="master-data-import-file-title">
          Unggah berkas
        </h2>
        <p className="mt-1 text-sm text-slate-600">CSV atau XLSX, maksimal 5 MB.</p>
      </div>
      <div
        className={`rounded-2xl border-2 border-dashed p-5 text-center transition sm:p-7 ${
          isDragging ? "border-teal-700 bg-teal-50" : "border-slate-300 bg-slate-50"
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
          id="master-data-import-file"
          onChange={handleFileChange}
          type="file"
        />
        <p className="text-sm font-semibold text-slate-800">
          Seret berkas ke sini atau pilih berkas
        </p>
        <label
          className="mt-3 inline-flex min-h-10 cursor-pointer items-center rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white transition hover:bg-teal-900 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-teal-800"
          htmlFor="master-data-import-file"
        >
          Pilih berkas
        </label>
        {file ? <p className="mt-3 break-all text-sm text-slate-700">{file.name}</p> : null}
      </div>
      {problem ? (
        <div className="space-y-1 rounded-xl border border-rose-200 bg-rose-50 p-4" role="alert">
          <p className="text-sm font-semibold text-rose-800">{problem.message}</p>
          <p className="text-sm leading-6 text-rose-700">{problem.guidance}</p>
        </div>
      ) : null}
      {isImporting ? (
        <p className="text-sm font-medium text-teal-800" role="status">
          Memproses berkas {copy.label.toLowerCase()}...
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-800 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          disabled={!isFileReady || isImporting}
          onClick={() => void onImport()}
          type="button"
        >
          {isImporting ? "Memproses..." : "Impor data"}
        </button>
      </div>
    </section>
  );
}

export function MasterDataImportScreen({
  kind = "student",
  onImport,
}: MasterDataImportScreenProps): React.JSX.Element {
  const copy = screenCopy[kind];
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<ImportProblem | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const isFileReady = file !== null && problem === null;

  function selectFile(selectedFile: File | null): void {
    setFile(selectedFile);
    setProblem(selectedFile ? problemForFile(selectedFile, kind) : null);
    setReport(null);
  }

  async function importFile(): Promise<void> {
    if (!file || !isFileReady || isImporting) return;

    setIsImporting(true);
    setProblem(null);
    setReport(null);

    try {
      const result = onImport ? await onImport(file) : await submitImport(kind, file);

      if (!result.ok) {
        setProblem({
          message: result.error.message,
          guidance: guidanceForImportError(result.error.code),
        });

        return;
      }

      setReport(result.data);
    } catch {
      setProblem({
        message: "Impor tidak dapat diproses. Coba lagi.",
        guidance: "Periksa koneksi lalu coba kembali.",
      });
    } finally {
      setIsImporting(false);
    }
  }

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
            Data master / {copy.label.toLowerCase()}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Impor {copy.label}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{copy.description}</p>
        </div>
        <Link
          className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          href={copy.backHref}
        >
          Kembali ke {copy.label.toLowerCase()}
        </Link>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <ImportTemplatePanel copy={copy} kind={kind} />
        <ImportFilePanel
          copy={copy}
          file={file}
          isFileReady={isFileReady}
          isImporting={isImporting}
          onFileSelect={selectFile}
          onImport={importFile}
          problem={problem}
        />
      </div>

      {report ? <MasterDataImportReport report={report} /> : null}
    </main>
  );
}
