export function MataKuliahLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" aria-label="Memuat daftar mata kuliah" className="space-y-6">
      <p className="sr-only" role="status">
        Memuat daftar mata kuliah…
      </p>
      <div className="h-20 animate-pulse rounded-2xl bg-slate-200" />
      <div className="min-h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </main>
  );
}
