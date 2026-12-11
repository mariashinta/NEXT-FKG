import Link from "next/link";

export function AdminBrand({ onNavigate }: { onNavigate?: () => void }): React.JSX.Element {
  return (
    <Link className="flex items-center gap-2.5 px-2.5 pb-7" href="/dashboard" onClick={onNavigate}>
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold font-heading text-[23px] font-extrabold tracking-[-2px] text-navy-deep"
      >
        N
      </span>
      <span className="min-w-0">
        <span className="block font-heading text-[22px] font-extrabold tracking-[-0.8px] text-white">
          NEXT
        </span>
        <span className="mt-px block truncate text-[9px] font-semibold uppercase tracking-[0.13em] text-[#96abc0]">
          Operasional Akademik
        </span>
      </span>
    </Link>
  );
}
