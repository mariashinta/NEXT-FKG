"use client";

import { Upload } from "lucide-react";
import type { ArchiveStatus } from "@/modules/archive";
import type { ClassContext } from "@/modules/classes";
import { ClassDetailHero } from "../../class-detail-hero";
import { ClassDetailTabs } from "../../class-detail-tabs";
import { ClassInfoEditButton, type ClassInfoEditConfig } from "../../class-info-edit-button";
import {
  ClassPageHeader,
  ClassStatusBadge,
  classCard,
  classPrimaryButton,
} from "../../class-patterns";
import {
  formatArchiveStatusLabel,
  formatArchiveTimestamp,
  type DerivedArchiveStatusSummary,
} from "./class-archive-helpers";

export function ClassArchiveHeader({
  classItem,
  edit = null,
  onOpenUpload,
}: {
  classItem: ClassContext;
  edit?: ClassInfoEditConfig | null;
  onOpenUpload?: () => void;
}): React.JSX.Element {
  return (
    <>
      <ClassPageHeader
        action={
          onOpenUpload ? (
            <button className={classPrimaryButton} onClick={onOpenUpload} type="button">
              <Upload aria-hidden="true" size={15} />
              Unggah dokumen
            </button>
          ) : undefined
        }
        description="Riwayat dokumen DHK dan DHUN yang diunggah untuk kelas ini."
        eyebrow="Dokumen / rincian arsip kelas"
        title="Riwayat Arsip Kelas"
      />
      <ClassDetailHero
        action={edit ? <ClassInfoEditButton classItem={classItem} config={edit} /> : undefined}
        classItem={classItem}
      />
      <ClassDetailTabs activeTab="archives" classId={classItem.id} />
    </>
  );
}

function StatusCard({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <article className={`${classCard} p-4`}>
      <h2 className="text-[10px] font-bold text-muted">{label}</h2>
      <div className="mt-3 flex flex-wrap items-center gap-2">{children}</div>
    </article>
  );
}

function StatusBadge({
  status,
  testId,
}: {
  status: ArchiveStatus;
  testId: string;
}): React.JSX.Element {
  return (
    <span data-testid={testId}>
      <ClassStatusBadge tone={status}>{formatArchiveStatusLabel(status)}</ClassStatusBadge>
    </span>
  );
}

export function ClassArchiveStatusSummary({
  summary,
}: {
  summary: DerivedArchiveStatusSummary;
}): React.JSX.Element {
  return (
    <section aria-label="Status arsip kelas" className="grid gap-3 sm:grid-cols-3">
      <StatusCard label="DHK · Daftar Hadir Kuliah">
        <StatusBadge status={summary.dhk} testId="archive-status-dhk" />
      </StatusCard>
      <StatusCard label="DHUN · Daftar Hadir Ujian dan Nilai">
        <StatusBadge status={summary.dhun} testId="archive-status-dhun" />
      </StatusCard>
      <StatusCard label="Kelengkapan arsip">
        <p
          className="font-heading text-[20px] font-extrabold leading-none text-navy"
          data-testid="archive-completeness"
        >
          {summary.completedKinds}/2
        </p>
        <p className="text-[10px] text-muted" data-testid="archive-last-changed">
          Pembaruan terakhir: {formatArchiveTimestamp(summary.lastChangedAt)}
        </p>
      </StatusCard>
    </section>
  );
}
