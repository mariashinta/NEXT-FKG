"use client";

import type { LucideIcon } from "lucide-react";
import {
  Archive,
  BookOpen,
  CalendarRange,
  GraduationCap,
  LayoutDashboard,
  Menu,
  School,
  UserRound,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AdminProfile } from "./admin-profile";
import type { SignOutAction } from "./sign-out-button";
import { AdminBrand } from "./admin-brand";
import {
  adminNavigationGroups,
  isNavigationItemActive,
  type AdminNavigationGroup,
} from "./admin-navigation";

const navigationIcons = [
  ["/dashboard", LayoutDashboard],
  ["/kelas", School],
  ["/arsip/verifikasi", Archive],
  ["/master-data/program-studi", GraduationCap],
  ["/master-data/tahun-ajaran", CalendarRange],
  ["/master-data/mata-kuliah", BookOpen],
  ["/master-data/mahasiswa", Users],
  ["/master-data/dosen", UserRound],
] as const satisfies readonly (readonly [string, LucideIcon])[];

function navigationIcon(href: string): LucideIcon {
  return navigationIcons.find(([candidate]) => candidate === href)?.[1] ?? LayoutDashboard;
}

const linkBaseClassName =
  "flex items-center gap-2.5 rounded-[9px] border-l-[3px] border-transparent px-2.5 py-2 text-[13px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold";

const activeLinkClassName = "border-gold bg-[#244d72] text-white";

const inactiveLinkClassName = "text-[#bdcad8] hover:bg-white/[0.07] hover:text-white";

function NavigationGroupLinks({
  group,
  pathname,
  onNavigate,
}: {
  group: AdminNavigationGroup;
  pathname: string | null;
  onNavigate?: () => void;
}): React.JSX.Element {
  return (
    <div className="mb-4">
      <p className="px-3 pb-2 text-[9px] font-bold uppercase tracking-[0.15em] text-[#8299b0]">
        {group.label}
      </p>
      {group.items.map((item) => {
        const isActive = isNavigationItemActive(pathname, item.href);
        const Icon = navigationIcon(item.href);

        return (
          <Link
            aria-current={isActive ? "page" : undefined}
            className={`${linkBaseClassName} ${isActive ? activeLinkClassName : inactiveLinkClassName}`}
            href={item.href}
            key={item.href}
            onClick={onNavigate}
          >
            <Icon
              aria-hidden="true"
              className="size-[17px] shrink-0 opacity-90"
              strokeWidth={1.8}
            />
            <span className="min-w-0">{item.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

function NavigationLinks({ onNavigate }: { onNavigate?: () => void }): React.JSX.Element {
  const pathname = usePathname();

  return (
    <nav aria-label="Navigasi Administrator" className="flex flex-col">
      {adminNavigationGroups.map((group) => (
        <NavigationGroupLinks
          group={group}
          key={group.label}
          onNavigate={onNavigate}
          pathname={pathname}
        />
      ))}
    </nav>
  );
}

export function DashboardNavigation(): React.JSX.Element {
  return <NavigationLinks />;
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

export function MobileAdminNavigation({
  signOutAction,
}: {
  signOutAction: SignOutAction;
}): React.JSX.Element {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const hasOpenedMenu = useRef(false);

  useEffect(() => {
    const desktop = window.matchMedia?.("(min-width: 761px)");

    if (!desktop) {
      return;
    }

    function closeOnDesktop(): void {
      if (desktop?.matches) {
        drawerRef.current?.close();
      }
    }

    desktop.addEventListener("change", closeOnDesktop);

    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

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
      <button
        aria-controls="mobile-admin-navigation"
        aria-expanded={isMenuOpen}
        aria-label="Menu"
        className="grid size-10 place-items-center rounded-lg text-navy transition hover:bg-app-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy nav:hidden"
        onClick={() => {
          drawerRef.current?.showModal();
          setIsMenuOpen(true);
        }}
        ref={menuButtonRef}
        type="button"
      >
        <Menu aria-hidden="true" className="size-5" strokeWidth={2} />
      </button>

      <dialog
        aria-label="Menu Administrator"
        className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[258px] max-w-[85vw] overflow-y-auto bg-navy-deep p-[15px] text-[#d8e2ed] shadow-2xl backdrop:bg-slate-950/40 nav:hidden"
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
        <div className="flex items-center justify-between border-b border-white/12 pb-4">
          <p className="text-base font-semibold text-white">Menu</p>
          <button
            aria-label="Tutup panel navigasi"
            className="grid size-10 place-items-center rounded-lg text-[#91a5ba] transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            onClick={() => drawerRef.current?.close()}
            ref={closeButtonRef}
            type="button"
          >
            <X aria-hidden="true" className="size-5" strokeWidth={2} />
          </button>
        </div>
        <div className="flex min-h-[calc(100dvh-8rem)] flex-col pt-4">
          <AdminBrand onNavigate={() => drawerRef.current?.close()} />
          <NavigationLinks onNavigate={() => drawerRef.current?.close()} />
          <AdminProfile signOutAction={signOutAction} />
        </div>
      </dialog>
    </>
  );
}
