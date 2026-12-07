export default function DhuLoading(): React.JSX.Element {
  return (
    <main aria-label="Memuat pratinjau DHUN" aria-busy="true" className="space-y-6" role="status">
      <div className="h-10 w-56 animate-pulse rounded-xl bg-slate-200" />
      <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
      <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />
      <p className="text-sm text-slate-600">Memuat pratinjau Daftar Hadir Ujian dan Nilai...</p>
    </main>
  );
}
