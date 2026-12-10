export default function DashboardLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" aria-label="Memuat ringkasan dasbor" className="space-y-6" role="status">
      <div className="h-10 w-48 animate-pulse rounded-xl bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="h-32 animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-32 animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-32 animate-pulse rounded-2xl bg-slate-200" />
      </div>
      <div className="h-56 animate-pulse rounded-2xl bg-slate-200" />
      <p className="text-sm text-slate-600">Memuat ringkasan dasbor…</p>
    </main>
  );
}
