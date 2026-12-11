import type { ArchiveCompleteness } from "@/modules/archive/client";

const updatedAtFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

export function formatDashboardUpdatedAt(isoTimestamp: string): string {
  const timestampMs = Date.parse(isoTimestamp);

  if (!Number.isFinite(timestampMs)) return "—";

  return updatedAtFormatter.format(new Date(timestampMs));
}

export function archiveCompletionPercentage(archive: ArchiveCompleteness): number {
  if (archive.classCount === 0) return 0;

  return Math.round((archive.completeClassCount / archive.classCount) * 100);
}
