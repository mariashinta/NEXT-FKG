export default function ClassArchiveLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" aria-label="Memuat arsip kelas" className="space-y-[13px]" role="status">
      <div className="h-10 w-56 animate-pulse rounded-lg bg-[#e3e9ee]" />
      <div className="h-24 animate-pulse rounded-card bg-[#e3e9ee]" />
      <div className="h-72 animate-pulse rounded-card bg-[#e3e9ee]" />
      <p className="text-[11px] text-muted">Memuat riwayat arsip kelas...</p>
    </main>
  );
}
