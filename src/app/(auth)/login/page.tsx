import Link from "next/link";
import { signInAction } from "@/app/actions/identity";
import { LoginForm } from "./login-form";

export default function LoginPage(): React.JSX.Element {
  return (
    <main className="grid min-h-screen bg-white nav:grid-cols-[1.08fr_0.92fr]">
      <section
        aria-labelledby="login-brand-heading"
        className="relative hidden flex-col justify-between overflow-hidden bg-navy-deep px-[8vw] py-[52px] text-white nav:flex"
        data-testid="login-brand-panel"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[220px] -right-[170px] size-[540px] rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[150px] -right-[95px] size-[390px] rounded-full border border-white/10"
        />

        <Link
          className="relative z-[1] inline-flex w-fit items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          href="/login"
        >
          <span
            aria-hidden="true"
            className="grid size-[39px] shrink-0 place-items-center rounded-xl bg-gold font-heading text-[23px] font-extrabold tracking-[-2px] text-navy-deep"
          >
            N
          </span>
          <span>
            <span className="block font-heading text-[22px] font-extrabold tracking-[-0.8px] text-white">
              NEXT
            </span>
            <span className="mt-px block text-[9px] font-semibold uppercase tracking-[0.13em] text-[#96abc0]">
              Operasional Akademik
            </span>
          </span>
        </Link>

        <div className="relative z-[1] max-w-[475px]">
          <p className="mb-1.5 text-[9px] font-extrabold uppercase tracking-[0.15em] text-gold">
            Fakultas Kedokteran Gigi
          </p>
          <p
            className="mb-3.5 mt-2.5 font-heading text-[clamp(32px,4.2vw,55px)] font-extrabold leading-[1.12] tracking-[-1.8px] text-white"
            id="login-brand-heading"
          >
            Kelola operasional akademik dengan lebih teratur.
          </p>
          <p className="max-w-[410px] text-[13px] leading-[1.5] text-[#b2c1cf]">
            Satu workspace untuk data master, kelas, dokumen perkuliahan, nilai, dan arsip
            pascasarjana serta spesialis.
          </p>
        </div>

        <p className="relative z-[1] text-[10px] text-[#8096ac]">
          © 2026 NEXT · Sistem Manajemen Operasional Akademik
        </p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-6 py-10 nav:px-[30px] nav:py-[30px]">
        <div className="w-full max-w-[390px]">
          <p className="mb-1.5 text-[9px] font-extrabold uppercase tracking-[0.15em] text-blue">
            Administrator Akademik FKG
          </p>
          <h1
            className="font-heading text-[25px] font-extrabold leading-tight tracking-[-0.5px] text-ink"
            id="login-heading"
          >
            Masuk ke NEXT
          </h1>
          <p className="mb-6 mt-[5px] text-[11px] leading-[1.5] text-muted">
            Gunakan akun administrator untuk melanjutkan.
          </p>

          <LoginForm action={signInAction} />

          <p className="mt-[15px] text-center text-[10px] text-muted">
            Akses terbatas untuk Administrator Akademik.
          </p>
        </div>
      </section>
    </main>
  );
}
