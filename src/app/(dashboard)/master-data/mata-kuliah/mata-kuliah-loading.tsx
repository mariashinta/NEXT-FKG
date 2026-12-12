import { masterDataCard } from "../master-data-patterns";

export function MataKuliahLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" aria-label="Memuat daftar mata kuliah" className="space-y-[13px]">
      <p className="sr-only" role="status">
        Memuat daftar mata kuliah…
      </p>
      <div aria-hidden="true" className="space-y-2">
        <div className="h-2.5 w-20 animate-pulse rounded bg-[#dce4eb]" />
        <div className="h-8 w-52 max-w-full animate-pulse rounded bg-[#dce4eb]" />
        <div className="h-3 w-80 max-w-full animate-pulse rounded bg-[#e8edf1]" />
      </div>
      <div className={`${masterDataCard} min-h-80 animate-pulse`} />
    </main>
  );
}
