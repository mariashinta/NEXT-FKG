import type { ArchiveStatus } from "./types";

export function toArchiveStatus(hasDocument: boolean): ArchiveStatus {
  return hasDocument ? "sudah_unggah" : "menunggu";
}

export function countCompletedKinds(dhk: ArchiveStatus, dhun: ArchiveStatus): 0 | 1 | 2 {
  if (dhk === "sudah_unggah" && dhun === "sudah_unggah") return 2;

  if (dhk === "sudah_unggah" || dhun === "sudah_unggah") return 1;

  return 0;
}
