export function ProgramStudiLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" className="space-y-6">
      <p className="sr-only" role="status">
        Memuat daftar program studi
      </p>
      <div aria-hidden="true" className="h-9 w-56 animate-pulse rounded-lg bg-slate-200" />
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex gap-3 border-b border-slate-200 p-5">
          <div aria-hidden="true" className="h-11 flex-1 animate-pulse rounded-xl bg-slate-100" />
          <div aria-hidden="true" className="h-11 w-52 animate-pulse rounded-xl bg-slate-100" />
        </div>
        <div className="divide-y divide-slate-100 px-5">
          {Array.from({ length: 5 }, (_, index) => (
            <div className="flex items-center gap-5 py-5" key={index}>
              <div aria-hidden="true" className="h-4 w-24 animate-pulse rounded bg-slate-200" />
              <div aria-hidden="true" className="h-4 flex-1 animate-pulse rounded bg-slate-100" />
              <div
                aria-hidden="true"
                className="h-6 w-12 animate-pulse rounded-full bg-slate-100"
              />
              <div aria-hidden="true" className="h-4 w-10 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
