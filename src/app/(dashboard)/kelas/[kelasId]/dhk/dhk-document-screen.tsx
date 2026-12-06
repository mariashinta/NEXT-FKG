import Link from "next/link";
import type { UUID } from "@/modules/classes";
import type { DocumentRequest, OperationalDocumentModel } from "@/modules/operational-documents";
import { ClassDetailTabs } from "../../class-detail-tabs";
import { DocumentExportControls } from "../documents/document-export-controls";
import { DhkPreview } from "./dhk-preview";

type DhkDocumentModel = Extract<OperationalDocumentModel, { kind: "dhk" }>;

export function DhkDocumentScreen({
  classId,
  errorMessage,
  model,
}: {
  classId: UUID;
  errorMessage: string | null;
  model: DhkDocumentModel | null;
}): React.JSX.Element {
  const context = model?.context;

  const semesterLabel = context
    ? `${context.semester.term} ${context.semester.startYear}/${context.semester.endYear}`
    : null;

  const request: DocumentRequest = { classId, kind: "dhk" };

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

      {context ? (
        <section
          aria-label="Konteks kelas"
          className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm"
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-teal-50 text-sm font-bold text-teal-900">
            {context.program.level}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="break-words text-base font-bold text-slate-950">
              {context.course.name}
            </h2>
            <p className="mt-1 break-words text-xs leading-5 text-slate-600">
              {context.name} · {context.course.code} · {context.program.name} · {semesterLabel}
            </p>
          </div>
        </section>
      ) : null}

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
          <DocumentExportControls disabled={!model} request={request} />
        </div>

        {model ? (
          <DhkPreview model={model} />
        ) : (
          <p
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-6 text-center text-sm text-amber-950"
            role="alert"
          >
            {errorMessage ?? "Pratinjau Daftar Hadir Kuliah belum dapat dimuat. Coba lagi."}
          </p>
        )}
      </section>
    </main>
  );
}
