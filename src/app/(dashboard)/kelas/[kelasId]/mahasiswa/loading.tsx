export default function ClassStudentsLoading(): React.JSX.Element {
  return (
    <main aria-label="Memuat roster kelas" className="space-y-4" role="status">
      <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />
      <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
      <p className="text-sm text-slate-600">Memuat roster mahasiswa...</p>
    </main>
  );
}
