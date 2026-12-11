export default function DashboardLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" aria-label="Memuat ringkasan dasbor" className="space-y-4" role="status">
      <div className="space-y-2">
        <div className="h-3 w-40 animate-pulse rounded bg-[#e3e9ef]" />
        <div className="h-8 w-48 animate-pulse rounded bg-[#e3e9ef]" />
      </div>
      <div className="grid grid-cols-2 gap-3 min-[1081px]:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div className="h-[108px] animate-pulse rounded-card bg-[#e3e9ef]" key={index} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3.5 min-[1081px]:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <div className="h-64 animate-pulse rounded-card bg-[#e3e9ef]" />
        <div className="h-64 animate-pulse rounded-card bg-[#e3e9ef]" />
      </div>
      <p className="text-sm text-muted">Memuat ringkasan dasbor…</p>
    </main>
  );
}
