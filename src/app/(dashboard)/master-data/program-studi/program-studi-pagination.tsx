import { ChevronLeft, ChevronRight } from "lucide-react";
import { programListPageHref } from "./program-studi-list-utils";

type PageControlProps = {
  disabled: boolean;
  href: string;
  label: string;
  direction: "previous" | "next";
};

function PageControl({ disabled, direction, href, label }: PageControlProps): React.JSX.Element {
  const icon =
    direction === "previous" ? (
      <ChevronLeft aria-hidden="true" size={18} />
    ) : (
      <ChevronRight aria-hidden="true" size={18} />
    );

  const className =
    "grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50";

  if (disabled) {
    return (
      <span aria-disabled="true" aria-label={label} className={`${className} text-slate-300`}>
        {icon}
      </span>
    );
  }

  return (
    <a aria-label={label} className={className} href={href}>
      {icon}
    </a>
  );
}

type ProgramStudiPaginationProps = {
  currentPage: number;
  level: string;
  pageSize: number;
  search: string;
  totalCount: number;
};

export function ProgramStudiPagination({
  currentPage,
  level,
  pageSize,
  search,
  totalCount,
}: ProgramStudiPaginationProps): React.JSX.Element | null {
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));

  if (totalCount === 0) return null;

  return (
    <footer className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <p aria-live="polite">
        Menampilkan {(currentPage - 1) * pageSize + 1}–
        {Math.min(currentPage * pageSize, totalCount)} dari {totalCount} program studi
      </p>
      <div className="flex items-center gap-3 self-end sm:self-auto">
        <span className="tabular-nums">
          Halaman {currentPage} dari {pageCount}
        </span>
        <PageControl
          direction="previous"
          disabled={currentPage <= 1}
          href={programListPageHref(currentPage - 1, search, level)}
          label="Halaman sebelumnya"
        />
        <PageControl
          direction="next"
          disabled={currentPage >= pageCount}
          href={programListPageHref(currentPage + 1, search, level)}
          label="Halaman berikutnya"
        />
      </div>
    </footer>
  );
}
