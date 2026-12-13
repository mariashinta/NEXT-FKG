export default function ArchiveVerificationLoading(): React.JSX.Element {
  return (
    <main
      aria-busy="true"
      aria-label="Memuat ringkasan arsip"
      className="space-y-[13px]"
      role="status"
    >
      <header className="space-y-2">
        <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-[#2f6d99]">
          Workspace / Arsip
        </p>
        <h1 className="font-heading text-[23px] font-extrabold leading-[1.2] tracking-[-0.8px] text-ink nav:text-[30px]">
          Arsip Digital
        </h1>
      </header>
      <p className="rounded-card border border-line bg-surface px-5 py-8 text-[11px] text-muted shadow-card">
        Memuat ringkasan arsip kelas…
      </p>
    </main>
  );
}
