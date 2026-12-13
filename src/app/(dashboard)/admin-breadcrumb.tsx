"use client";

import { usePathname } from "next/navigation";
import { activeNavigationLabel } from "./admin-navigation";

export function AdminBreadcrumb(): React.JSX.Element {
  const pathname = usePathname();
  const label = activeNavigationLabel(pathname) ?? "Administrator";

  return (
    <div className="min-w-0 truncate text-xs text-muted">
      NEXT{" "}
      <span aria-hidden="true" className="px-1 text-[#c0cad2]">
        /
      </span>
      <b className="font-bold text-ink">{label}</b>
    </div>
  );
}
