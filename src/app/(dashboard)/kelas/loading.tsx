import { classCard } from "./class-patterns";

export default function ClassesLoading(): React.JSX.Element {
  return (
    <main className="space-y-[13px]">
      <header>
        <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-[#2f6d99]">
          Akademik / kelas aktif
        </p>
        <h1 className="mt-1.5 font-heading text-[23px] font-extrabold leading-[1.2] tracking-[-0.8px] text-ink nav:text-[30px]">
          Manajemen Kelas
        </h1>
        <p className="mt-1.5 max-w-3xl text-xs leading-5 text-muted">
          Kelola kelas dengan nama otomatis dari jenjang, kode program studi, dan tahun angkatan.
        </p>
      </header>
      <section className={classCard} aria-busy="true">
        <p className="px-5 py-10 text-center text-[11px] text-muted" role="status">
          Memuat daftar kelas…
        </p>
      </section>
    </main>
  );
}
