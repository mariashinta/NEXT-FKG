export function SemesterLoading(): React.JSX.Element {
  return (
    <main aria-label="Memuat daftar semester" className="animate-pulse space-y-6" role="status">
      <span className="sr-only">Memuat daftar semester</span>
      <div className="space-y-3">
        <div className="h-3 w-24 rounded bg-slate-200" />
        <div className="h-9 w-64 max-w-full rounded bg-slate-200" />
        <div className="h-4 w-96 max-w-full rounded bg-slate-200" />
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="h-16 border-b border-slate-200 bg-slate-50" />
        {Array.from({ length: 3 }, (_, index) => (
          <div className="h-16 border-b border-slate-100 px-5 py-5" key={index}>
            <div className="h-5 w-2/3 rounded bg-slate-100" />
          </div>
        ))}
      </div>
    </main>
  );
}
