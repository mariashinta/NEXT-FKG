import Link from "next/link";
import { signInAction } from "@/app/actions/identity";
import { LoginForm } from "./login-form";

export default function LoginPage(): React.JSX.Element {
  return (
    <main className="min-h-screen bg-[#f4f7f7] lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(28rem,0.95fr)]">
      <section className="relative hidden overflow-hidden bg-[#0b2425] px-12 py-10 text-white lg:flex lg:min-h-screen lg:flex-col xl:px-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-36 size-[34rem] rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-12 size-[22rem] rounded-full border border-white/10"
        />
        <Link className="relative inline-flex w-fit items-center gap-3" href="/login">
          <span className="grid size-12 place-items-center rounded-2xl bg-[#d8ece6] text-lg font-bold tracking-tight text-[#123d3d]">
            N
          </span>
          <span>
            <span className="block text-base font-semibold tracking-wide">NEXT</span>
            <span className="block text-xs font-medium tracking-[0.2em] text-white/65">FKG</span>
          </span>
        </Link>

        <div className="relative my-auto max-w-xl py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#9dc8bb]">
            Fakultas Kedokteran Gigi
          </p>
          <h2 className="mt-6 max-w-lg text-5xl font-semibold leading-[1.08] tracking-tight xl:text-6xl">
            Satu ruang kerja untuk layanan akademik.
          </h2>
          <p className="mt-6 max-w-lg text-base leading-7 text-white/70">
            Kelola data, kelas, dokumen operasional, dan arsip akademik dalam satu tempat.
          </p>

          <div className="mt-12 grid max-w-lg grid-cols-3 gap-3">
            {[
              ["01", "Data master"],
              ["02", "Kelas & nilai"],
              ["03", "Arsip"],
            ].map(([number, label]) => (
              <div className="border-t border-white/20 pt-3" key={number}>
                <p className="text-xs font-semibold tracking-[0.16em] text-[#9dc8bb]">{number}</p>
                <p className="mt-2 text-sm font-medium text-white/85">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-white/50">Sistem Manajemen Operasional Akademik</p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-md">
          <Link className="mb-10 inline-flex items-center gap-3 lg:hidden" href="/login">
            <span className="grid size-11 place-items-center rounded-2xl bg-[#0b4544] text-base font-bold text-white">
              N
            </span>
            <span>
              <span className="block text-sm font-bold tracking-wide text-slate-950">NEXT</span>
              <span className="block text-[0.65rem] font-semibold tracking-[0.2em] text-slate-500">
                FKG
              </span>
            </span>
          </Link>

          <div className="rounded-[1.75rem] border border-slate-200/80 bg-white p-6 shadow-[0_24px_80px_-36px_rgba(15,40,42,0.28)] sm:p-9">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#edf6f3] px-3 py-1.5 text-xs font-semibold text-[#23605b]">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-[#3b8a79]" />
              Portal Administrator
            </div>
            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-slate-950">Masuk</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Masuk untuk melanjutkan ke ruang kerja akademik FKG.
            </p>
            <LoginForm action={signInAction} />
            <p className="mt-7 border-t border-slate-100 pt-5 text-center text-xs leading-5 text-slate-500">
              Akses ini hanya untuk Administrator Akademik FKG.
            </p>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            NEXT FKG <span aria-hidden="true">·</span> Sistem Operasional Akademik
          </p>
        </div>
      </section>
    </main>
  );
}
