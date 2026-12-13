"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { ImportKind, ImportReport } from "@/modules/master-data";
import { MasterDataHeader, masterDataSecondaryButton } from "./master-data-patterns";
import { MasterDataImportFormatPanel } from "./master-data-import-format-panel";
import { MasterDataImportReport } from "./master-data-import-report";
import {
  guidanceForImportError,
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
  const [report, setReport] = useState<ImportReport | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const fileProblem = file ? problemForFile(file, kind) : null;
  const isFileReady = file !== null && fileProblem === null;

  function selectFile(selectedFile: File | null): void {
    if (isImporting) return;

    setFile(selectedFile);
    setProblem(null);
    setReport(null);
  }

  async function importFile(): Promise<void> {
    if (!file || !isFileReady || isImporting) return;

    setIsImporting(true);
    setProblem(null);
    setReport(null);

    try {
      const result = await submitImport(kind, file);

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
          isFileReady={isFileReady}
          isImporting={isImporting}
          onFileSelect={selectFile}
          onImport={importFile}
          problem={fileProblem ?? problem}
        />
      </div>

      {report ? <MasterDataImportReport copy={copy} report={report} /> : null}
    </main>
  );
}
