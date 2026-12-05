export default function ClassLecturersLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" className="space-y-6" aria-label="Memuat penugasan dosen">
      <div className="h-10 w-48 animate-pulse rounded-xl bg-slate-200" />
      <div className="h-28 animate-pulse rounded-2xl bg-slate-200" />
      <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
      <p className="sr-only">Memuat penugasan dosen...</p>
    </main>
  );
}
