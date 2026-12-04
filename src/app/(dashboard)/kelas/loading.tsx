export default function ClassesLoading(): React.JSX.Element {
  return (
    <main className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
          Manajemen kelas
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Kelas</h1>
      </header>
      <p
        className="rounded-xl border border-slate-200 bg-white px-5 py-8 text-sm text-slate-600"
        role="status"
      >
        Memuat daftar kelas…
      </p>
    </main>
  );
}
