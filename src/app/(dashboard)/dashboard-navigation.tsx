"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const navigation = [
  { href: "/dashboard", label: "Dasbor" },
  { href: "/master-data/program-studi", label: "Data Master" },
  { href: "/kelas", label: "Kelas" },
  { href: "/operasional/formulir-nilai", label: "Dokumen Operasional" },
  { href: "/arsip/verifikasi", label: "Arsip" },
];

function NavigationLinks({ onNavigate }: { onNavigate?: () => void }): React.JSX.Element {
  return (
    <>
      {navigation.map((item) => (
        <Link
          className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          href={item.href}
          key={item.href}
          onClick={onNavigate}
        >
          {item.label}
        </Link>
      ))}
    </>
  );
}

export function DashboardNavigation(): React.JSX.Element {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const hasOpenedMenu = useRef(false);

  useEffect(() => {
    if (!isMenuOpen) {
      if (hasOpenedMenu.current) {
        menuButtonRef.current?.focus();
      }

      return;
    }

    hasOpenedMenu.current = true;
    closeButtonRef.current?.focus();

    function closeOnEscape(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    }

    window.addEventListener("keydown", closeOnEscape);

    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isMenuOpen]);

  return (
    <>
      <nav
        aria-label="Navigasi Administrator"
        className="hidden flex-1 items-center gap-x-1 xl:flex"
      >
        <NavigationLinks />
      </nav>

      <button
        aria-controls="mobile-admin-navigation"
        aria-expanded={isMenuOpen}
        className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 xl:hidden"
        onClick={() => setIsMenuOpen(true)}
        ref={menuButtonRef}
        type="button"
      >
        <span aria-hidden="true" className="grid gap-1">
          <span className="h-0.5 w-4 rounded bg-current" />
          <span className="h-0.5 w-4 rounded bg-current" />
          <span className="h-0.5 w-4 rounded bg-current" />
        </span>
        Menu
      </button>

      {isMenuOpen ? (
        <div className="fixed inset-0 z-50 xl:hidden">
          <button
            aria-label="Tutup menu navigasi"
            className="absolute inset-0 cursor-default bg-slate-950/40"
            onClick={() => setIsMenuOpen(false)}
            type="button"
          />
          <aside
            aria-label="Menu Administrator"
            className="relative flex h-full w-72 max-w-[85vw] flex-col bg-white p-5 shadow-2xl"
            id="mobile-admin-navigation"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <p className="text-base font-semibold text-slate-950">Menu</p>
              <button
                aria-label="Tutup panel navigasi"
                className="grid size-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                onClick={() => setIsMenuOpen(false)}
                ref={closeButtonRef}
                type="button"
              >
                <span aria-hidden="true" className="text-xl leading-none">
                  ×
                </span>
              </button>
            </div>
            <nav aria-label="Navigasi Administrator" className="flex flex-col gap-1 pt-4">
              <NavigationLinks onNavigate={() => setIsMenuOpen(false)} />
            </nav>
          </aside>
        </div>
      ) : null}
    </>
  );
}
