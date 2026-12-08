/** Revalidate class detail, archive history, verification, and dashboard routes after archive changes. */
export function revalidateArchiveViews(
  revalidatePath: (path: string) => void,
  classId: string,
): void {
  const normalizedClassId = classId.toLowerCase();

  revalidatePath(`/kelas/${normalizedClassId}`);
  revalidatePath(`/kelas/${normalizedClassId}/arsip`);
  revalidatePath("/arsip/verifikasi");
  revalidatePath("/dashboard");
}
