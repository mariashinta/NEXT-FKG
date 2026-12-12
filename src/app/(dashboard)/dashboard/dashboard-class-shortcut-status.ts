import type { ClassPickerClass, ClassPickerOptions } from "@/modules/classes";

type PickerStatusInput = {
  classesShown: number;
  hasCurrentResults: boolean;
  initialError: string | null;
  isLoading: boolean;
  loadError: string | null;
  options: ClassPickerOptions | null;
  selectedClass: ClassPickerClass | null;
  semesterId: string;
};

function pickerIsLoading(
  isLoading: boolean,
  semesterId: string,
  hasCurrentResults: boolean,
  loadError: string | null,
): boolean {
  return isLoading || Boolean(semesterId && !hasCurrentResults && !loadError);
}

export function pickerStatus({
  classesShown,
  hasCurrentResults,
  initialError,
  isLoading,
  loadError,
  options,
  selectedClass,
  semesterId,
}: PickerStatusInput): string {
  if (initialError) return initialError;

  if (pickerIsLoading(isLoading, semesterId, hasCurrentResults, loadError)) {
    return "Memuat kelas...";
  }

  if (!options) return "Pilih semester untuk mencari kelas.";

  if (options.classes.total === 0)
    return "Tidak ada kelas yang cocok. Ubah filter atau kata kunci.";

  if (selectedClass) return `${selectedClass.name} dipilih.`;

  if (options.classes.total > classesShown) {
    return `Menampilkan ${classesShown} dari ${options.classes.total} kelas. Persempit filter atau kata kunci.`;
  }

  return `${options.classes.total} kelas ditemukan.`;
}
