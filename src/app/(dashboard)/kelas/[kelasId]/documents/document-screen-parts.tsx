"use client";

import Link from "next/link";
import type { DocumentContext } from "@/modules/operational-documents";

export type DocumentScreenError = {
  code: string;
  message: string;
};

export function isEmptyOrMissingDocumentError(code: string): boolean {
  return code === "EMPTY_ROSTER" || code === "NO_SAVED_GRADES" || code === "NOT_FOUND";
}

export function DocumentClassContextHeader({
  context,
}: {
  context: DocumentContext;
}): React.JSX.Element {
  const semesterLabel = `${context.semester.term} ${context.semester.startYear}/${context.semester.endYear}`;

  return (
    <section
      aria-label="Konteks kelas"
      className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-teal-50 text-sm font-bold text-teal-900">
        {context.program.level}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="break-words text-base font-bold text-slate-950">{context.course.name}</h2>
        <p className="mt-1 break-words text-xs leading-5 text-slate-600">
          {context.name} · {context.course.code} · {context.program.name} · {semesterLabel}
        </p>
      </div>
    </section>
  );
}

export function DocumentAlert({
  error,
  isRetrying,
  onRetry,
}: {
  error: DocumentScreenError;
  isRetrying: boolean;
  onRetry?: () => void;
}): React.JSX.Element {
  if (isEmptyOrMissingDocumentError(error.code)) {
    return (
      <p
        className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-6 text-center text-sm text-amber-950"
        role={error.code === "NO_SAVED_GRADES" ? "status" : "alert"}
      >
        {error.message}
      </p>
    );
  }

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-900"
      role="alert"
    >
      <p className="min-w-0 flex-1 font-medium">{error.message}</p>
      {error.code === "UNAUTHENTICATED" ? (
        <Link
          className="inline-flex min-h-10 items-center rounded-xl border border-rose-300 bg-white px-4 font-semibold text-rose-900 hover:bg-rose-100"
          href="/login"
        >
          Masuk kembali
        </Link>
      ) : onRetry ? (
        <button
          className="min-h-10 rounded-xl border border-rose-300 bg-white px-4 font-semibold text-rose-900 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={isRetrying}
          onClick={onRetry}
          type="button"
        >
          {isRetrying ? "Memuat ulang..." : "Coba lagi"}
        </button>
      ) : null}
    </div>
  );
}
