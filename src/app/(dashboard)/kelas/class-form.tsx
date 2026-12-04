"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { ClassContext, ClassInput } from "@/modules/classes";
import { classInputSchema } from "@/modules/classes/schemas";
import type { ClassCreationOptions } from "@/modules/master-data";
import {
  ClassFormHeading,
  ClassNamePreview,
  CohortYearField,
  CourseField,
  NoActiveSemesterNotice,
  ProgramField,
  SemesterField,
} from "./class-form-fields";

type ClassFormProps = {
  options: ClassCreationOptions;
  classItem?: ClassContext;
  onCancel: () => void;
  onSave: (input: ClassInput) => void;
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

export function ClassForm({
  options,
  classItem,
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
  const cohortYear = useWatch({ control, name: "cohortYear" });
  const courses = options.courses.filter((course) => course.programId === programId);
  const program = options.programs.find((candidate) => candidate.id === programId);
  const dialogRef = useRef<HTMLDialogElement>(null);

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
  }, []);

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

      <form className="space-y-5 px-6 py-5" noValidate onSubmit={handleSubmit(onSave)}>
        <NoActiveSemesterNotice show={!classItem && options.semesters.length === 0} />

        <SemesterField
          classItem={classItem}
          error={errors.semesterId?.message}
          options={options}
          register={register}
        />
        <ProgramField
          error={errors.programId?.message}
          onChange={() => setValue("courseId", "")}
          options={options}
          register={register}
        />
        <CourseField
          courses={courses}
          error={errors.courseId?.message}
          programId={programId}
          register={register}
        />
        <CohortYearField error={errors.cohortYear?.message} register={register} />

        <ClassNamePreview cohortYear={cohortYear} program={program} />

        <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <button
            className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            onClick={onCancel}
            type="button"
          >
            Batal
          </button>
          <button
            className="min-h-11 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white transition hover:bg-teal-900 disabled:cursor-wait disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            {classItem ? "Simpan perubahan" : "Simpan kelas"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
