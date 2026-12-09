import type { ArchiveStatus } from "./types";

const timestampFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

/** Format domain archive status into its Indonesian UI and CSV label. */
export function formatArchiveStatusLabel(status: ArchiveStatus): string {
  return status === "sudah_unggah" ? "Sudah Unggah" : "Menunggu";
}

/** Format an ISO archive timestamp in Asia/Jakarta or return an em-dash marker when empty. */
export function formatArchiveTimestamp(isoTimestamp: string | null): string {
  if (!isoTimestamp) return "—";

  const timestampMs = Date.parse(isoTimestamp);

  if (!Number.isFinite(timestampMs)) return "—";

  return timestampFormatter.format(new Date(timestampMs));
}
