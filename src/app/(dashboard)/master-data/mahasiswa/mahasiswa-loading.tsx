export function MahasiswaLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" aria-live="polite" className="space-y-6">
      <p className="sr-only" role="status">
        Memuat daftar mahasiswa
      </p>
      <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
      <div className="h-96 animate-pulse rounded-2xl bg-white shadow-sm" />
    </main>
  );
}
