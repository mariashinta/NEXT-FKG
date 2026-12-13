import type { AttendanceScan } from "@/modules/attendance";
import { previewScanUrl } from "./attendance-types";

export type PrintTab = {
  opener: unknown;
  print: () => void;
  addEventListener: (type: string, listener: () => void, options?: { once?: boolean }) => void;
};

function openBrowserTab(url: string): PrintTab | null {
  return window.open(url, "_blank");
}

/** Open the selected scan in a browser tab and send it to the browser print dialog. */
export function printScan(
  classId: string,
  scan: AttendanceScan,
  onError: (message: string) => void,
  openTab: (url: string) => PrintTab | null = openBrowserTab,
): void {
  const tab = openTab(previewScanUrl(classId, scan.id, true));

  if (!tab) {
    onError("Izinkan pop-up untuk mencetak berkas ini.");

    return;
  }

  try {
    tab.opener = null;
  } catch {
    // Browsers may reject an opener assignment; printing still proceeds.
  }

  tab.addEventListener(
    "load",
    () => {
      try {
        tab.print();
      } catch {
        onError("Gunakan tombol cetak pada penampil berkas.");
      }
    },
    { once: true },
  );
}
