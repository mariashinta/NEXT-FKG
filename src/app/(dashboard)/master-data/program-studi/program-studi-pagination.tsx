import { ChevronLeft, ChevronRight } from "lucide-react";
import { masterDataFooter, masterDataPageButton } from "../master-data-patterns";

type ProgramStudiPaginationProps = {
  currentPage: number;
  limit: number;
  onPageChange: (page: number) => void;
  pageCount: number;
  total: number;
};

export function ProgramStudiPagination({
  currentPage,
  limit,
  onPageChange,
  pageCount,
  total,
}: ProgramStudiPaginationProps): React.JSX.Element {
  const firstVisible = total === 0 ? 0 : (currentPage - 1) * limit + 1;

  const lastVisible = Math.min(currentPage * limit, total);

  return (
    <footer className={masterDataFooter}>
      <p aria-live="polite">
        Menampilkan {firstVisible}–{lastVisible} dari {total} program studi
      </p>
      <div className="flex items-center gap-2">
        <span className="tabular-nums">
          Halaman {currentPage} dari {pageCount}
        </span>
        <button
          aria-label="Halaman sebelumnya"
          className={masterDataPageButton}
          disabled={currentPage <= 1}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          type="button"
        >
          <ChevronLeft aria-hidden="true" size={15} />
        </button>
        <button
          aria-label="Halaman berikutnya"
          className={masterDataPageButton}
          disabled={currentPage >= pageCount}
          onClick={() => onPageChange(Math.min(pageCount, currentPage + 1))}
          type="button"
        >
          <ChevronRight aria-hidden="true" size={15} />
        </button>
      </div>
    </footer>
  );
}
