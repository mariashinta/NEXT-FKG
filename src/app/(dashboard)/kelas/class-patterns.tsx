import type { ReactNode } from "react";
import type { ArchiveStatus } from "@/modules/archive/client";

export const classCard = "overflow-hidden rounded-card border border-line bg-surface shadow-card";

export const classPrimaryButton =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-navy bg-navy px-[13px] text-sm font-bold text-white shadow-[0_4px_10px_rgba(24,58,92,0.14)] transition hover:border-blue hover:bg-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-wait disabled:border-navy/70 disabled:bg-navy/70";

export const classSecondaryButton =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-[13px] text-sm font-bold text-navy transition hover:border-[#cbd7e2] hover:bg-[#f7fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-wait disabled:opacity-60";

export const classSmallButton =
  "inline-flex min-h-9 items-center justify-center rounded-lg border border-line bg-white px-2.5 text-[10px] font-bold text-navy transition hover:border-[#cbd7e2] hover:bg-[#f7fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-wait disabled:opacity-60";

export const classPrimarySmallButton =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-navy bg-navy px-2.5 text-[10px] font-bold text-white shadow-[0_4px_10px_rgba(24,58,92,0.14)] transition hover:border-blue hover:bg-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-wait disabled:border-navy/70 disabled:bg-navy/70";

export const classDangerSmallButton =
  "inline-flex min-h-9 items-center justify-center rounded-lg border border-[#f1d8d9] bg-white px-2.5 text-[10px] font-bold text-danger transition hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:cursor-wait disabled:opacity-60";

export const classToolbar = "flex flex-wrap items-center gap-2";

export const classControl =
  "min-h-10 rounded-lg border border-[#dce4eb] bg-white px-[11px] text-base text-ink outline-none transition focus:border-blue focus:ring-4 focus:ring-blue-pale";

export const classFieldLabel = "text-[11px] font-bold text-[#506174]";

export const classInput =
  "mt-1.5 min-h-11 w-full rounded-lg border border-[#dce4eb] bg-white px-[11px] text-base text-ink outline-none transition placeholder:text-[#9aa7b4] focus:border-blue focus:ring-4 focus:ring-blue-pale aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger-soft";

export const classFormError = "text-[11px] font-medium text-danger";

export const classFormActions =
  "flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:flex-wrap sm:justify-end";

export const classTableHeadCell =
  "bg-[#fcfdfe] px-3 py-2.5 text-[9px] font-extrabold uppercase tracking-[0.08em] text-[#506174]";

export const classTableRow =
  "border-b border-[#edf1f4] transition-colors last:border-b-0 hover:bg-[#fbfcfd]";

export const classTableCell = "px-3 py-3 text-[11px] text-ink";

export const classFooter =
  "flex flex-wrap items-center justify-between gap-3 border-t border-line px-3.5 py-[11px] text-[10px] text-muted";

export const classNotice =
  "flex items-start gap-[9px] rounded-[9px] border border-[#d9e8f2] bg-[#f3f9fc] px-[13px] py-[11px] text-[10px] leading-[1.5] text-[#315c78]";

export const classNoticeSuccess =
  "flex items-start gap-[9px] rounded-[9px] border border-[#cde8d9] bg-[#f1faf4] px-[13px] py-[11px] text-[10px] leading-[1.5] text-[#28734f]";

export function ClassEditOptionsAlert({ message }: { message: string }): React.JSX.Element {
  return (
    <p
      className="rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[11px] leading-5 text-danger"
      role="alert"
    >
      {message}
    </p>
  );
}

type ClassPageHeaderProps = {
  action?: ReactNode;
  description: string;
  eyebrow: string;
  title: string;
};

export function ClassPageHeader({
  action,
  description,
  eyebrow,
  title,
}: ClassPageHeaderProps): React.JSX.Element {
  return (
    <header className="flex flex-col gap-[18px] nav:flex-row nav:items-end nav:justify-between">
      <div className="min-w-0">
        <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-[#2f6d99]">
          {eyebrow}
        </p>
        <h1 className="mt-1.5 font-heading text-[23px] font-extrabold leading-[1.2] tracking-[-0.8px] text-ink nav:text-[30px]">
          {title}
        </h1>
        <p className="mt-1.5 max-w-3xl text-xs leading-5 text-muted">{description}</p>
      </div>
      {action ? (
        <div className="flex w-full flex-wrap items-center gap-2 [&>*]:w-full nav:w-auto nav:[&>*]:w-auto">
          {action}
        </div>
      ) : null}
    </header>
  );
}

export function ClassNotice({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <div className={classNotice} role="status">
      <span aria-hidden="true" className="mt-1.5 size-[6px] shrink-0 rounded-full bg-ok" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function ClassStatusBadge({
  children,
  tone,
}: {
  children: ReactNode;
  tone: ArchiveStatus;
}): React.JSX.Element {
  const toneClass = tone === "sudah_unggah" ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn";

  return (
    <span
      className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-extrabold ${toneClass}`}
    >
      <span aria-hidden="true" className="size-[5px] rounded-full bg-current" />
      {children}
    </span>
  );
}
