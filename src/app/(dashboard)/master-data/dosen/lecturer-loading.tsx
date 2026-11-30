export function LecturerLoading(): React.JSX.Element {
  return (
    <main className="space-y-6" aria-busy="true">
      <p className="sr-only" role="status">
        Memuat data dosen...
      </p>
      <div className="h-24 animate-pulse rounded-2xl bg-slate-200" aria-hidden="true" />
      <div className="h-64 animate-pulse rounded-2xl bg-slate-200" aria-hidden="true" />
    </main>
  );
}
