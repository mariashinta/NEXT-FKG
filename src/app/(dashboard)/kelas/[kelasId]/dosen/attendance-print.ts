import type { AttendanceScan } from "@/modules/attendance";
import { printScanUrl } from "./attendance-types";

export type PrintTab = { opener: unknown };

function openBrowserTab(url: string): PrintTab | null {
  return window.open(url, "_blank");
}

/** Open the authenticated print page for the selected scan. */
export function printScan(
  classId: string,
  scan: AttendanceScan,
  onError: (message: string) => void,
  openTab: (url: string) => PrintTab | null = openBrowserTab,
): void {
  const tab = openTab(printScanUrl(classId, scan.id));

  if (!tab) {
    onError("Izinkan pop-up untuk mencetak berkas ini.");

    return;
  }

  try {
    tab.opener = null;
  } catch {
    // Browsers may reject an opener assignment; the print page still opens.
  }
}
