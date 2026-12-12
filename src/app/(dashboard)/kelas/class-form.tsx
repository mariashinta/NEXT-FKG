"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { ClassContext, ClassInput } from "@/modules/classes";
import type { ClassRecord, UUID } from "@/modules/classes";
import { classInputSchema } from "@/modules/classes/client";
import type { ClassCreationOptions } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import {
  ClassFormHeading,
  ClassNamePreview,
  CohortYearField,
  CourseField,
  NoActiveSemesterNotice,
  ProgramField,
  SemesterField,
} from "./class-form-fields";
import { classFormActions, classPrimaryButton, classSecondaryButton } from "./class-patterns";

type ClassFormProps = {
  options: ClassCreationOptions;
  classItem?: ClassContext;
  loadOptions: (programId: UUID) => Promise<Result<ClassCreationOptions>>;
  onCancel: () => void;
  onSave: (input: ClassInput) => Promise<Result<ClassRecord>>;
};

type CourseOptionsState = {
  programId: string;
  status: "ready" | "loading" | "error";
  courses: ClassCreationOptions["courses"];
  error?: string;
};

type CourseOptionsController = {
  courses: ClassCreationOptions["courses"];
  isLoading: boolean;
  error?: string;
  changeProgram: (programId: string) => void;
  retry: () => void;
};

type ClassSaveController = {
  error?: string;
  save: (input: ClassInput) => Promise<void>;
};

function keepClassFormFocusInside(event: React.KeyboardEvent<HTMLDialogElement>): void {
  if (event.key !== "Tab") return;

  const focusableElements = event.currentTarget.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  );

  const firstFocusable = focusableElements.item(0);

  const lastFocusable = focusableElements.item(focusableElements.length - 1);

  if (event.shiftKey && document.activeElement === firstFocusable) {
    event.preventDefault();
    lastFocusable?.focus();
  } else if (!event.shiftKey && document.activeElement === lastFocusable) {
    event.preventDefault();
    firstFocusable?.focus();
  }
}

function getDefaultValues(classItem?: ClassContext): ClassInput {
  if (!classItem) return { semesterId: "", programId: "", courseId: "", cohortYear: 0 };

  return {
    semesterId: classItem.semesterId,
    programId: classItem.programId,
    courseId: classItem.courseId,
    cohortYear: classItem.cohortYear,
  };
}

function useClassDialog(dialogRef: { current: HTMLDialogElement | null }): void {
  useEffect(() => {
    const dialog = dialogRef.current;
    const restoreFocusTo = document.activeElement;

    if (!dialog) return;

    dialog.showModal?.();
    dialog.setAttribute("open", "");

    return () => {
      if (dialog.open) dialog.close?.();

      dialog.removeAttribute("open");

      if (restoreFocusTo instanceof HTMLElement) restoreFocusTo.focus();
    };
  }, [dialogRef]);
}

function useCourseOptions(
  selectedProgramId: string,
  initialProgramId: string,
  loadOptions: ClassFormProps["loadOptions"],
  clearCourse: () => void,
): CourseOptionsController {
  const latestRequest = useRef(0);

  const [retryCount, setRetryCount] = useState(0);

  const [state, setState] = useState<CourseOptionsState>(() => ({
    programId: initialProgramId,
    status: initialProgramId ? "loading" : "ready",
    courses: [],
  }));

  useEffect(() => {
    const requestId = ++latestRequest.current;

    if (!selectedProgramId) return;

    void loadOptions(selectedProgramId)
      .then((result) => {
        if (requestId !== latestRequest.current) return;

        setState(
          result.ok
            ? {
                programId: selectedProgramId,
                status: "ready",
                courses: result.data.courses.filter(
                  (course) => course.programId === selectedProgramId,
                ),
              }
            : {
                programId: selectedProgramId,
                status: "error",
                courses: [],
                error: result.error.message,
              },
        );
      })
      .catch(() => {
        if (requestId === latestRequest.current) {
          setState({
            programId: selectedProgramId,
            status: "error",
            courses: [],
            error: "Mata Kuliah belum dapat dimuat. Coba lagi.",
          });
        }
      });

    return () => {
      latestRequest.current += 1;
    };
  }, [loadOptions, retryCount, selectedProgramId]);

  function changeProgram(programId: string): void {
    clearCourse();
    setState({ programId, status: programId ? "loading" : "ready", courses: [] });
  }

  function retry(): void {
    setState({ programId: selectedProgramId, status: "loading", courses: [] });
    setRetryCount((current) => current + 1);
  }

  const current = state.programId === selectedProgramId ? state : null;

  return {
    courses: current?.status === "ready" ? current.courses : [],
    isLoading: Boolean(selectedProgramId) && (current === null || current.status === "loading"),
    error: current?.status === "error" ? current.error : undefined,
    changeProgram,
    retry,
  };
}

function useClassSave(onSave: ClassFormProps["onSave"]): ClassSaveController {
  const [error, setError] = useState<string>();

  async function save(input: ClassInput): Promise<void> {
    setError(undefined);

    try {
      const result = await onSave(input);

      if (!result.ok) setError(result.error.message);
    } catch {
      setError("Informasi kelas belum dapat disimpan. Coba lagi.");
    }
  }

  return { error, save };
}

export function ClassForm({
  options,
  classItem,
  loadOptions,
  onCancel,
  onSave,
}: ClassFormProps): React.JSX.Element {
  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    setValue,
  } = useForm<ClassInput>({
    defaultValues: getDefaultValues(classItem),
    resolver: zodResolver(classInputSchema),
  });

  const programId = useWatch({ control, name: "programId" });
  const courseId = useWatch({ control, name: "courseId" });
  const cohortYear = useWatch({ control, name: "cohortYear" });
  const program = options.programs.find((candidate) => candidate.id === programId);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const courseOptions = useCourseOptions(programId, classItem?.programId ?? "", loadOptions, () =>
    setValue("courseId", ""),
  );

  const { error: saveError, save } = useClassSave(onSave);

  useClassDialog(dialogRef);

  return (
    <dialog
      aria-labelledby="class-form-title"
      className="m-auto max-h-[min(90vh,48rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border-0 bg-white p-0 shadow-2xl backdrop:bg-slate-950/45"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onKeyDown={keepClassFormFocusInside}
      ref={dialogRef}
    >
      <ClassFormHeading isEditing={Boolean(classItem)} />

      <form
        className="grid gap-[13px] px-[21px] pb-5 nav:grid-cols-2"
        noValidate
        onSubmit={handleSubmit(save)}
      >
        {saveError ? (
          <p
            className="rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[11px] leading-5 text-danger"
            role="alert"
          >
            {saveError}
          </p>
        ) : null}
        <div className="nav:col-span-2">
          <NoActiveSemesterNotice show={!classItem && options.semesters.length === 0} />
        </div>

        <ProgramField
          error={errors.programId?.message}
          onChange={courseOptions.changeProgram}
          options={options}
          register={register}
        />
        <CohortYearField error={errors.cohortYear?.message} register={register} />
        <div className="nav:col-span-2">
          <CourseField
            courses={courseOptions.courses}
            courseId={courseId}
            error={errors.courseId?.message}
            isLoading={courseOptions.isLoading}
            loadError={courseOptions.error}
            onRetry={courseOptions.retry}
            programId={programId}
            register={register}
          />
        </div>
        <div className="nav:col-span-2">
          <ClassNamePreview cohortYear={cohortYear} program={program} />
        </div>
        <div className="nav:col-span-2">
          <SemesterField
            classItem={classItem}
            error={errors.semesterId?.message}
            options={options}
            register={register}
          />
        </div>

        <footer className={`${classFormActions} nav:col-span-2`}>
          <button className={classSecondaryButton} onClick={onCancel} type="button">
            Batal
          </button>
          <button className={classPrimaryButton} disabled={isSubmitting} type="submit">
            {classItem ? "Simpan perubahan" : "Simpan kelas"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
