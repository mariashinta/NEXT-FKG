"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { ClassContext } from "@/modules/classes";
import { ClassDetailHero, type ClassHeroClass } from "../../class-detail-hero";
import { ClassDetailTabs, type ClassDetailTab } from "../../class-detail-tabs";
import type { ClassInfoEditConfig } from "../../class-info-edit-button";
import { ClassInfoEditButton } from "../../class-info-edit-button";
import { ClassEditOptionsAlert, ClassPageHeader, classCard } from "../../class-patterns";

export type DocumentScreenError = {
  code: string;
  message: string;
};

export function isEmptyOrMissingDocumentError(code: string): boolean {
  return code === "EMPTY_ROSTER" || code === "NO_SAVED_GRADES" || code === "NOT_FOUND";
}

type DocumentPageChromeProps = {
  activeTab: ClassDetailTab;
  classId: string;
  classItem: ClassHeroClass | null;
  description: string;
  edit?: ClassInfoEditConfig | null;
  editOptionsError?: string | null;
  eyebrow: string;
  title: string;
};

function isFullClassContext(classItem: ClassHeroClass | null): classItem is ClassContext {
  return classItem !== null && "programId" in classItem;
}

export function DocumentPageChrome({
  activeTab,
  classId,
  classItem,
  description,
  edit = null,
  editOptionsError = null,
  eyebrow,
  title,
}: DocumentPageChromeProps): React.JSX.Element {
  const editAction =
    edit && isFullClassContext(classItem) ? (
      <ClassInfoEditButton classItem={classItem} config={edit} />
    ) : undefined;

  return (
    <>
      <ClassPageHeader description={description} eyebrow={eyebrow} title={title} />
      {classItem ? <ClassDetailHero action={editAction} classItem={classItem} /> : null}
      {editOptionsError ? <ClassEditOptionsAlert message={editOptionsError} /> : null}
      <ClassDetailTabs activeTab={activeTab} classId={classId} />
    </>
  );
}

type DocumentPreviewPanelProps = {
  children: ReactNode;
  controls: ReactNode;
  description: string;
  headingId: string;
  title: string;
};

export function DocumentPreviewPanel({
  children,
  controls,
  description,
  headingId,
  title,
}: DocumentPreviewPanelProps): React.JSX.Element {
  return (
    <section aria-labelledby={headingId} className={`${classCard} p-[18px]`}>
      <div className="flex flex-col gap-[14px] min-[1080px]:flex-row min-[1080px]:items-end min-[1080px]:justify-between">
        <div className="min-w-0">
          <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-blue">
            Dokumen kelas
          </p>
          <h2
            className="mt-1.5 font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
            id={headingId}
          >
            {title}
          </h2>
          <p className="mt-1 text-[10px] leading-4 text-muted">{description}</p>
        </div>
        <div className="min-w-0">{controls}</div>
      </div>
      <div className="mt-[14px] space-y-3">{children}</div>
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
        className="rounded-[9px] border border-line bg-[#f8fafb] px-[13px] py-8 text-center text-[11px] leading-5 text-muted"
        role={error.code === "NO_SAVED_GRADES" ? "status" : "alert"}
      >
        {error.message}
      </p>
    );
  }

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[11px] text-danger"
      role="alert"
    >
      <p className="min-w-0 flex-1 font-medium leading-5">{error.message}</p>
      {error.code === "UNAUTHENTICATED" ? (
        <Link
          className="inline-flex min-h-10 items-center rounded-lg border border-danger/30 bg-white px-4 font-semibold text-danger hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
          href="/login"
        >
          Masuk kembali
        </Link>
      ) : onRetry ? (
        <button
          className="min-h-10 rounded-lg border border-danger/30 bg-white px-4 font-semibold text-danger hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:cursor-not-allowed disabled:opacity-50"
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
