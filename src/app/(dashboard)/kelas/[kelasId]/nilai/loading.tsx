export default function ClassGradesLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" aria-label="Memuat lembar nilai" className="space-y-6" role="status">
      <div className="h-10 w-48 animate-pulse rounded-xl bg-slate-200" />
      <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
      <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
      <p className="text-sm text-slate-600">Memuat lembar nilai...</p>
    </main>
  );
}
