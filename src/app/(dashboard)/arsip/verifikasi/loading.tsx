export default function ArchiveVerificationLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" aria-label="Memuat ringkasan arsip" className="space-y-6" role="status">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
          Workspace / Arsip
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">Verifikasi Arsip</h1>
      </header>
      <p className="rounded-2xl border border-slate-200 bg-white px-5 py-8 text-sm text-slate-600 shadow-sm">
        Memuat ringkasan arsip kelas…
      </p>
    </main>
  );
}
