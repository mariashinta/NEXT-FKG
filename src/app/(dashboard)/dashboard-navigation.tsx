"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const navigation = [
  { href: "/dashboard", label: "Dasbor" },
  { href: "/master-data/program-studi", label: "Data Master" },
  { href: "/master-data/tahun-ajaran", label: "Tahun Ajaran" },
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

function keepDrawerFocusInside(event: React.KeyboardEvent<HTMLDialogElement>): void {
  if (event.key !== "Tab") {
    return;
  }

  const focusableElements = event.currentTarget.querySelectorAll<HTMLElement>(
    "a[href], button:not(:disabled)",
  );

  const firstFocusable = focusableElements[0];
  const lastFocusable = focusableElements[focusableElements.length - 1];

  if (event.shiftKey && document.activeElement === firstFocusable) {
    event.preventDefault();
    lastFocusable?.focus();
  } else if (!event.shiftKey && document.activeElement === lastFocusable) {
    event.preventDefault();
    firstFocusable?.focus();
  }
}

export function DashboardNavigation(): React.JSX.Element {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const drawerRef = useRef<HTMLDialogElement>(null);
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
        onClick={() => {
          drawerRef.current?.showModal();
          setIsMenuOpen(true);
        }}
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

      <dialog
        aria-label="Menu Administrator"
        className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-72 max-w-[85vw] overflow-y-auto bg-white p-5 shadow-2xl backdrop:bg-slate-950/40 xl:hidden"
        id="mobile-admin-navigation"
        onKeyDown={keepDrawerFocusInside}
        onClick={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();

          if (event.clientX > bounds.right) {
            event.currentTarget.close();
          }
        }}
        onClose={() => setIsMenuOpen(false)}
        ref={drawerRef}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <p className="text-base font-semibold text-slate-950">Menu</p>
          <button
            aria-label="Tutup panel navigasi"
            className="grid size-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
            onClick={() => drawerRef.current?.close()}
            ref={closeButtonRef}
            type="button"
          >
            <span aria-hidden="true" className="text-xl leading-none">
              ×
            </span>
          </button>
        </div>
        <nav aria-label="Navigasi Administrator" className="flex flex-col gap-1 pt-4">
          <NavigationLinks onNavigate={() => drawerRef.current?.close()} />
        </nav>
      </dialog>
    </>
  );
}
