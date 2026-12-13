"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { ImportKind, ImportPreview, ImportReport } from "@/modules/master-data";
import { MasterDataHeader, masterDataSecondaryButton } from "./master-data-patterns";
import { MasterDataImportFormatPanel } from "./master-data-import-format-panel";
import { MasterDataImportPreview } from "./master-data-import-preview";
import { MasterDataImportReport } from "./master-data-import-report";
import {
  guidanceForImportError,
  previewImport,
  problemForFile,
  screenCopy,
  submitImport,
  type ImportProblem,
} from "./master-data-import-support";
import { MasterDataImportUploadPanel } from "./master-data-import-upload-panel";

export function MasterDataImportScreen({
  kind = "student",
}: {
  kind?: ImportKind;
}): React.JSX.Element {
  const copy = screenCopy[kind];
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<ImportProblem | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const isBusy = isPreviewing || isImporting;

  function resetOutcome(): void {
    setProblem(null);
    setPreview(null);
    setReport(null);
  }

  function applyFailure(error: { code: string; message: string }): void {
    setProblem({
      message: error.message,
      guidance: guidanceForImportError(error.code),
    });
  }

  async function checkFile(selectedFile: File): Promise<void> {
    setIsPreviewing(true);
    resetOutcome();

    try {
      const result = await previewImport(kind, selectedFile);

      if (!result.ok) {
        applyFailure(result.error);

        return;
      }

      setPreview(result.data);
    } catch {
      setProblem({
        message: "Pratinjau impor tidak dapat diproses. Coba lagi.",
        guidance: "Periksa koneksi lalu coba kembali.",
      });
    } finally {
      setIsPreviewing(false);
    }
  }

  function selectFile(selectedFile: File | null): void {
    if (isBusy) return;

    setFile(selectedFile);
    resetOutcome();

    if (!selectedFile) return;

    const problem = problemForFile(selectedFile, kind);

    if (problem) {
      setProblem(problem);

      return;
    }

    void checkFile(selectedFile);
  }

  async function confirmImport(): Promise<void> {
    if (!file || !preview || preview.valid === 0 || isBusy) return;

    setIsImporting(true);
    setProblem(null);
    setReport(null);

    try {
      const result = await submitImport(kind, file);

      if (!result.ok) {
        applyFailure(result.error);

        return;
      }

      setPreview(null);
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
    <main className="space-y-[13px]">
      <MasterDataHeader
        action={
          <Link className={masterDataSecondaryButton} href={copy.backHref}>
            <ArrowLeft aria-hidden="true" size={15} />
            Kembali ke {copy.label.toLowerCase()}
          </Link>
        }
        description={copy.description}
        title={`Impor ${copy.label}`}
      />

      <div className="grid gap-[13px] nav:grid-cols-2">
        <MasterDataImportFormatPanel copy={copy} kind={kind} />
        <MasterDataImportUploadPanel
          copy={copy}
          file={file}
          isBusy={isBusy}
          isPreviewing={isPreviewing}
          onFileSelect={selectFile}
          problem={problem}
        />
      </div>

      {preview ? (
        <MasterDataImportPreview
          copy={copy}
          isImporting={isImporting}
          onConfirm={() => void confirmImport()}
          preview={preview}
        />
      ) : null}

      {report ? <MasterDataImportReport copy={copy} report={report} /> : null}
    </main>
  );
}
