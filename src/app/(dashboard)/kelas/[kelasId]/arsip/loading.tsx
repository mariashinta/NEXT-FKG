export default function ClassArchiveLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" aria-label="Memuat arsip kelas" className="space-y-6" role="status">
      <div className="h-10 w-56 animate-pulse rounded-xl bg-slate-200" />
      <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
      <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />
      <p className="text-sm text-slate-600">Memuat riwayat arsip kelas...</p>
    </main>
  );
}
