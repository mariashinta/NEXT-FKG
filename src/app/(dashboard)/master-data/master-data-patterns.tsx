import type { ReactNode, Ref } from "react";

export const masterDataCard =
  "overflow-hidden rounded-card border border-line bg-surface shadow-card";

export const masterDataPrimaryButton =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-navy bg-navy px-[13px] text-sm font-bold text-white shadow-[0_4px_10px_rgba(24,58,92,0.14)] transition hover:border-blue hover:bg-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-wait disabled:border-navy/70 disabled:bg-navy/70";

export const masterDataSecondaryButton =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-[13px] text-sm font-bold text-navy transition hover:border-[#cbd7e2] hover:bg-[#f7fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-wait disabled:opacity-60";

export const masterDataDangerButton =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-danger/25 bg-white px-[13px] text-sm font-bold text-danger transition hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:cursor-wait disabled:opacity-60";

export const masterDataSmallButton =
  "inline-flex min-h-9 items-center justify-center rounded-lg border border-line bg-white px-2.5 text-[10px] font-bold text-navy transition hover:border-[#cbd7e2] hover:bg-[#f7fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-wait disabled:opacity-60";

export const masterDataSmallDangerButton =
  "inline-flex min-h-9 items-center justify-center rounded-lg border border-danger/25 bg-white px-2.5 text-[10px] font-bold text-danger transition hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:cursor-wait disabled:opacity-60";

export const masterDataPageButton =
  "grid size-8 place-items-center rounded-md border border-line bg-white text-navy transition hover:bg-[#f7fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-not-allowed disabled:text-muted/50";

export const masterDataToolbar = "flex flex-wrap items-center gap-2";

export const masterDataSearchField = "relative min-w-[205px] flex-1 max-nav:basis-full";

export const masterDataSearchInput =
  "min-h-10 w-full rounded-lg border border-[#dce4eb] bg-white pl-[34px] pr-[11px] text-base text-ink outline-none transition placeholder:text-[#9aa7b4] focus:border-blue focus:ring-4 focus:ring-blue-pale";

export const masterDataControl =
  "min-h-10 rounded-lg border border-[#dce4eb] bg-white px-[11px] text-base text-ink outline-none transition focus:border-blue focus:ring-4 focus:ring-blue-pale";

export const masterDataFieldLabel = "text-[11px] font-bold text-[#506174]";

export const masterDataInput =
  "mt-1.5 min-h-11 w-full rounded-lg border border-[#dce4eb] bg-white px-[11px] text-base text-ink outline-none transition placeholder:text-[#9aa7b4] focus:border-blue focus:ring-4 focus:ring-blue-pale aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger-soft";

export const masterDataFormError = "text-[11px] font-medium text-danger";

export const masterDataFormActions =
  "flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:flex-wrap sm:justify-end";

export const masterDataTableHeadCell =
  "bg-[#fcfdfe] px-3 py-2.5 text-[9px] font-extrabold uppercase tracking-[0.08em] text-[#506174]";

export const masterDataTableRow =
  "border-b border-[#edf1f4] transition-colors last:border-b-0 hover:bg-[#fbfcfd]";

export const masterDataTableCell = "px-3 py-3 text-[11px] text-ink";

export const masterDataFooter =
  "flex flex-wrap items-center justify-between gap-3 border-t border-line px-3.5 py-[11px] text-[10px] text-muted";

type StatusTone = "active" | "inactive" | "info" | "pending" | "warning";

const statusToneClass: Record<StatusTone, string> = {
  active: "bg-ok-soft text-[#1b6b4b]",
  inactive: "bg-danger-soft text-[#a53b45]",
  info: "bg-blue-pale text-[#2f6d99]",
  pending: "bg-[#f0f3f6] text-[#506174]",
  warning: "bg-warn-soft text-[#8a5512]",
};

export function MasterDataHeader({
  action,
  description,
  title,
}: {
  action: ReactNode;
  description: string;
  title: string;
}): React.JSX.Element {
  return (
    <header className="flex flex-col gap-[18px] nav:flex-row nav:items-end nav:justify-between">
      <div className="min-w-0">
        <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-[#2f6d99]">
          Data master
        </p>
        <h1 className="mt-1.5 font-heading text-[23px] font-extrabold leading-[1.2] tracking-[-0.8px] text-ink nav:text-[30px]">
          {title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-xs leading-5 text-[#506174]">{description}</p>
      </div>
      <div className="flex w-full flex-wrap items-center gap-2 [&>*]:w-full nav:w-auto nav:[&>*]:w-auto">
        {action}
      </div>
    </header>
  );
}

const noticeToneClass = {
  danger: "border-danger/25 bg-danger-soft text-[#a53b45]",
  info: "border-[#d9e8f2] bg-[#f3f9fc] text-[#315c78]",
  success: "border-ok/25 bg-ok-soft text-[#1b6b4b]",
  warning: "border-warn/25 bg-warn-soft text-[#815a20]",
};

export function MasterDataNotice({
  children,
  role,
  tone = "info",
}: {
  children: ReactNode;
  role?: "alert" | "status";
  tone?: keyof typeof noticeToneClass;
}): React.JSX.Element {
  return (
    <div
      className={`flex items-start gap-[9px] rounded-[9px] border px-[13px] py-[11px] text-[10px] leading-[1.5] ${noticeToneClass[tone]}`}
      role={role}
    >
      <span aria-hidden="true" className="mt-1.5 size-[6px] shrink-0 rounded-full bg-current" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function MasterDataStatus({
  children,
  tone,
}: {
  children: ReactNode;
  tone: StatusTone;
}): React.JSX.Element {
  return (
    <span
      className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-extrabold ${statusToneClass[tone]}`}
    >
      <span aria-hidden="true" className="size-[5px] rounded-full bg-current" />
      {children}
    </span>
  );
}

export function MasterDataEmptyState({
  description,
  icon,
  title,
}: {
  description: string;
  icon: ReactNode;
  title: string;
}): React.JSX.Element {
  return (
    <div className="px-5 py-10 text-center">
      <div
        aria-hidden="true"
        className="mx-auto grid size-[42px] place-items-center rounded-[13px] bg-[#edf3f7] text-[#7890a4]"
      >
        {icon}
      </div>
      <h2 className="mt-3 font-heading text-[13px] font-bold text-ink">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-[10px] leading-5 text-muted">{description}</p>
    </div>
  );
}

export function MasterDataTable({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}): React.JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] border-collapse whitespace-nowrap text-left">
        <caption className="sr-only">{label}</caption>
        {children}
      </table>
    </div>
  );
}

export function MasterDataField({
  children,
  className,
  error,
  errorId,
  htmlFor,
  label,
}: {
  children: ReactNode;
  className?: string;
  error?: string;
  errorId: string;
  htmlFor: string;
  label: string;
}): React.JSX.Element {
  return (
    <div className={className}>
      <label className={`block ${masterDataFieldLabel}`} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? (
        <p className={`mt-1.5 ${masterDataFormError}`} id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function MasterDataDialog({
  children,
  onClose,
  ref,
  subtitle,
  title,
  titleId,
}: {
  children: ReactNode;
  onClose: () => void;
  ref?: Ref<HTMLElement>;
  subtitle?: string;
  title: string;
  titleId: string;
}): React.JSX.Element {
  function handleKeyDown(event: React.KeyboardEvent<HTMLElement>): void {
    if (event.key === "Escape") onClose();

    if (event.key !== "Tab") return;

    const focusableElements = event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );

    const firstFocusable = focusableElements.item(0);
    const lastFocusable = focusableElements.item(focusableElements.length - 1);

    if (event.shiftKey && document.activeElement === firstFocusable) {
      event.preventDefault();
      lastFocusable.focus();
    }

    if (!event.shiftKey && document.activeElement === lastFocusable) {
      event.preventDefault();
      firstFocusable.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[rgba(13,29,46,0.46)] p-[18px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby={titleId}
        aria-modal="true"
        className="my-auto max-h-[90vh] w-full max-w-[620px] overflow-auto rounded-2xl bg-white p-[21px] shadow-[0_22px_70px_rgba(15,35,55,0.25)]"
        onKeyDown={handleKeyDown}
        ref={ref}
        role="dialog"
        tabIndex={-1}
      >
        <header className="mb-[17px] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              className="font-heading text-lg font-extrabold leading-[1.3] tracking-[-0.4px] text-ink"
              id={titleId}
            >
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-1 break-words text-[11px] leading-5 text-muted">{subtitle}</p>
            ) : null}
          </div>
          <button
            aria-label="Tutup dialog"
            className="grid size-[30px] shrink-0 place-items-center rounded-lg bg-[#f2f5f7] text-lg leading-none text-muted transition hover:bg-[#e8edf1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
