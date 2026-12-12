"use client";

import { useEffect, useRef, useState } from "react";
import type { ClassPickerClass, ClassPickerFilters, ClassPickerOptions } from "@/modules/classes";
import type { SemesterDto } from "@/modules/master-data";
import { ClassShortcutForm } from "./dashboard-class-shortcut-form";
import {
  classShortcutDefinitions,
  classShortcutPath,
  type ClassShortcutLoader,
  type ShortcutDestination,
} from "./dashboard-class-shortcut-types";

type ClassShortcutDialogProps = {
  defaultSemesterId: string;
  destination: ShortcutDestination;
  initialError: string | null;
  load: ClassShortcutLoader;
  navigate(path: string): void;
  onClose(): void;
  semesters: SemesterDto[];
};

function destinationLabel(destination: ShortcutDestination): string {
  return classShortcutDefinitions.find(({ key }) => key === destination)?.label ?? "Pilih kelas";
}

function buildFilters(
  semesterId: string,
  programId: string,
  courseId: string,
  query: string,
): ClassPickerFilters {
  const filters: ClassPickerFilters = { semesterId };

  if (programId) filters.programId = programId;

  if (courseId) filters.courseId = courseId;

  if (query.trim()) filters.query = query.trim();

  return filters;
}

type PickerStatusInput = {
  classesShown: number;
  initialError: string | null;
  isLoading: boolean;
  options: ClassPickerOptions | null;
  selectedClass: ClassPickerClass | null;
};

function pickerStatus({
  classesShown,
  initialError,
  isLoading,
  options,
  selectedClass,
}: PickerStatusInput): string {
  if (initialError) return initialError;

  if (isLoading) return "Memuat kelas...";

  if (!options) return "Pilih semester untuk mencari kelas.";

  if (options.classes.total === 0)
    return "Tidak ada kelas yang cocok. Ubah filter atau kata kunci.";

  if (selectedClass) return `${selectedClass.name} dipilih.`;

  if (options.classes.total > classesShown) {
    return `Menampilkan ${classesShown} dari ${options.classes.total} kelas. Persempit filter atau kata kunci.`;
  }

  return `${options.classes.total} kelas ditemukan.`;
}

export function ClassShortcutDialog({
  defaultSemesterId,
  destination,
  initialError,
  load,
  navigate,
  onClose,
  semesters,
}: ClassShortcutDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const latestRequest = useRef(0);
  const [semesterId, setSemesterId] = useState(defaultSemesterId);
  const [programId, setProgramId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<ClassPickerOptions | null>(null);
  const [hasCurrentResults, setHasCurrentResults] = useState(false);
  const [selectedClass, setSelectedClass] = useState<ClassPickerClass | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    const restoreFocusTo = document.activeElement;

    if (!dialog) return;

    dialog.showModal?.();
    dialog.setAttribute("open", "");

    inputRef.current?.focus();

    return () => {
      if (dialog.open) dialog.close?.();
      dialog.removeAttribute("open");

      if (restoreFocusTo instanceof HTMLElement) restoreFocusTo.focus();
    };
  }, []);

  useEffect(() => {
    if (!semesterId || initialError) return;

    const requestId = latestRequest.current + 1;
    latestRequest.current = requestId;
    const delay = query.trim() ? 200 : 0;

    const timeout = setTimeout(() => {
      setIsLoading(true);
      setLoadError(null);

      void load(buildFilters(semesterId, programId, courseId, query))
        .then((result) => {
          if (requestId !== latestRequest.current) return;

          setIsLoading(false);

          if (!result.ok) {
            setOptions(null);
            setHasCurrentResults(false);
            setLoadError(result.error.message);

            return;
          }

          setOptions(result.data);
          setHasCurrentResults(true);
          setSelectedClass((current) =>
            current && result.data.classes.items.some(({ id }) => id === current.id)
              ? current
              : null,
          );
          setProgramId((current) =>
            current && !result.data.programs.some(({ id }) => id === current) ? "" : current,
          );
          setCourseId((current) =>
            current && !result.data.courses.some(({ id }) => id === current) ? "" : current,
          );

          if (document.activeElement === inputRef.current) setListOpen(true);
        })
        .catch(() => {
          if (requestId !== latestRequest.current) return;

          setIsLoading(false);
          setOptions(null);
          setHasCurrentResults(false);
          setLoadError("Pilihan kelas belum dapat dimuat. Coba lagi.");
        });
    }, delay);

    return () => {
      clearTimeout(timeout);
      latestRequest.current += 1;
    };
  }, [courseId, initialError, load, programId, query, reloadToken, semesterId]);

  function clearSelection(): void {
    setHasCurrentResults(false);
    setSelectedClass(null);
    setActiveIndex(-1);
  }

  function changeSemester(value: string): void {
    setSemesterId(value);
    setProgramId("");
    setCourseId("");
    clearSelection();
    setOptions(null);

    if (!value) {
      setIsLoading(false);
      setLoadError(null);
    }
  }

  function changeProgram(value: string): void {
    setProgramId(value);
    setCourseId("");
    clearSelection();
  }

  function changeCourse(value: string): void {
    setCourseId(value);
    clearSelection();
  }

  function changeQuery(value: string): void {
    setQuery(value);
    clearSelection();
    setListOpen(true);
  }

  function selectClass(item: ClassPickerClass): void {
    setSelectedClass(item);
    setActiveIndex(-1);
    setListOpen(false);
  }

  function openSelectedClass(): void {
    if (!hasCurrentResults || !selectedClass) return;

    navigate(classShortcutPath(destination, selectedClass.id));
  }

  const classes = hasCurrentResults ? (options?.classes.items ?? []) : [];
  const controlsDisabled = !semesterId || Boolean(initialError);

  const status = pickerStatus({
    classesShown: classes.length,
    initialError,
    isLoading,
    options,
    selectedClass,
  });

  return (
    <dialog
      aria-labelledby="class-shortcut-dialog-title"
      aria-modal="true"
      className="fixed inset-0 m-auto max-h-[90vh] w-[min(620px,94vw)] overflow-auto rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-950/40"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      ref={dialogRef}
    >
      <div className="space-y-4 p-[21px] max-[620px]:p-[17px]">
        <header className="flex items-start justify-between gap-3">
          <h2
            className="font-heading text-lg font-extrabold tracking-[-0.4px] text-ink"
            id="class-shortcut-dialog-title"
          >
            {destinationLabel(destination)}
          </h2>
          <button
            aria-label="Tutup dialog"
            className="grid size-[30px] place-items-center rounded-lg bg-[#f2f5f7] text-lg text-muted transition hover:bg-[#e8edf1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </header>

        <ClassShortcutForm
          activeIndex={activeIndex}
          classes={classes}
          controlsDisabled={controlsDisabled}
          courseId={courseId}
          courses={options?.courses ?? []}
          initialError={initialError}
          inputRef={inputRef}
          isLoading={isLoading}
          listOpen={listOpen}
          loadError={loadError}
          onActiveIndexChange={setActiveIndex}
          onCancel={onClose}
          onChangeCourse={changeCourse}
          onChangeProgram={changeProgram}
          onChangeQuery={changeQuery}
          onChangeSemester={changeSemester}
          onOpenChange={setListOpen}
          onRetry={() => setReloadToken((token) => token + 1)}
          onSelect={selectClass}
          onSubmit={openSelectedClass}
          programId={programId}
          programs={options?.programs ?? []}
          query={query}
          selectedClass={selectedClass}
          semesterId={semesterId}
          semesters={semesters}
          status={status}
        />
      </div>
    </dialog>
  );
}
