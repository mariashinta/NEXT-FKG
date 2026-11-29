"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { ApiError, Result } from "@/modules/shared";
import type { CourseDto, CourseInput, ProgramDto } from "@/modules/master-data";
import { courseInputSchema } from "@/modules/master-data/course-schemas";
import type { UseFormClearErrors, UseFormRegisterReturn, UseFormSetError } from "react-hook-form";

type MataKuliahFormProps = {
  course?: CourseDto;
  programs: ProgramDto[];
  onCancel: () => void;
  onSave: (input: CourseInput) => Promise<Result<CourseDto>>;
};

type CourseFieldProps = {
  children: ReactNode;
  errorId: string;
  errorMessage?: string;
  htmlFor: string;
  label: string;
};

function CourseField({
  children,
  errorId,
  errorMessage,
  htmlFor,
  label,
}: CourseFieldProps): React.JSX.Element {
  return (
    <div>
      <label className="block text-sm font-semibold text-slate-800" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {errorMessage ? (
        <p className="mt-1.5 text-sm font-medium text-rose-700" id={errorId} role="alert">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

const inputClassName =
  "mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950 outline-none transition focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 aria-[invalid=true]:border-rose-500";

function CourseServerError({ message }: { message: string | null }): React.JSX.Element | null {
  if (!message) return null;

  return (
    <p
      className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
      role="alert"
    >
      {message}
    </p>
  );
}

function CourseCodeField({
  errorMessage,
  field,
  duplicate,
}: {
  errorMessage?: string;
  field: UseFormRegisterReturn<"code">;
  duplicate: boolean;
}): React.JSX.Element {
  const description =
    [errorMessage ? "course-code-error" : null, duplicate ? "course-code-hint" : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <CourseField
      errorId="course-code-error"
      errorMessage={errorMessage}
      htmlFor="course-code"
      label="Kode mata kuliah"
    >
      <input
        aria-describedby={description}
        aria-invalid={Boolean(errorMessage)}
        autoComplete="off"
        className={inputClassName}
        id="course-code"
        maxLength={50}
        {...field}
      />
      {duplicate ? (
        <p className="mt-1.5 text-xs leading-5 text-slate-600" id="course-code-hint">
          Gunakan kode mata kuliah yang belum terdaftar.
        </p>
      ) : null}
    </CourseField>
  );
}

function CourseNameField({
  errorMessage,
  field,
}: {
  errorMessage?: string;
  field: UseFormRegisterReturn<"name">;
}): React.JSX.Element {
  return (
    <CourseField
      errorId="course-name-error"
      errorMessage={errorMessage}
      htmlFor="course-name"
      label="Nama mata kuliah"
    >
      <input
        aria-describedby={errorMessage ? "course-name-error" : undefined}
        aria-invalid={Boolean(errorMessage)}
        autoComplete="off"
        className={inputClassName}
        id="course-name"
        maxLength={255}
        {...field}
      />
    </CourseField>
  );
}

function CourseProgramField({
  errorMessage,
  field,
  programs,
}: {
  errorMessage?: string;
  field: UseFormRegisterReturn<"programId">;
  programs: ProgramDto[];
}): React.JSX.Element {
  return (
    <CourseField
      errorId="course-program-error"
      errorMessage={errorMessage}
      htmlFor="course-program"
      label="Program Studi"
    >
      <select
        aria-describedby={errorMessage ? "course-program-error" : undefined}
        aria-invalid={Boolean(errorMessage)}
        className={inputClassName}
        id="course-program"
        {...field}
      >
        <option value="">Pilih Program Studi</option>
        {programs.map((program) => (
          <option key={program.id} value={program.id}>
            {program.code} — {program.name}
          </option>
        ))}
      </select>
      {programs.length === 0 ? (
        <p className="mt-1.5 text-xs leading-5 text-amber-800">
          Tambahkan Program Studi sebelum membuat mata kuliah.
        </p>
      ) : null}
    </CourseField>
  );
}

type CourseFieldName = "code" | "name" | "programId";

function initialValues(course?: CourseDto): CourseInput {
  return course
    ? { code: course.code, name: course.name, programId: course.programId }
    : { code: "", name: "", programId: "" };
}

function isCourseField(field: string): field is CourseFieldName {
  return field === "code" || field === "name" || field === "programId";
}

function setCourseErrorFields(error: ApiError, setError: UseFormSetError<CourseInput>): void {
  if (error.code === "CONFLICT") setError("code", { message: error.message });

  for (const issue of error.issues ?? []) {
    const field = issue.field ?? "";

    if (isCourseField(field)) setError(field, { message: issue.message });
  }
}

async function submitCourse(
  input: CourseInput,
  onSave: MataKuliahFormProps["onSave"],
  clearErrors: UseFormClearErrors<CourseInput>,
  setError: UseFormSetError<CourseInput>,
  setServerError: (message: string | null) => void,
): Promise<void> {
  setServerError(null);
  clearErrors();

  try {
    const result = await onSave(input);

    if (result.ok) return;

    setServerError(result.error.code === "CONFLICT" ? null : result.error.message);
    setCourseErrorFields(result.error, setError);
  } catch {
    setServerError("Data mata kuliah belum dapat diproses. Coba lagi.");
  }
}

export function MataKuliahForm({
  course,
  programs,
  onCancel,
  onSave,
}: MataKuliahFormProps): React.JSX.Element {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    formState: { errors, isSubmitting },
    clearErrors,
    handleSubmit,
    register,
    setError,
  } = useForm<CourseInput>({
    defaultValues: initialValues(course),
    resolver: zodResolver(courseInputSchema),
  });

  const duplicateCode = errors.code?.message === "Kode mata kuliah sudah digunakan.";

  return (
    <form
      className="space-y-5 px-6 py-5"
      noValidate
      onSubmit={handleSubmit((input) =>
        submitCourse(input, onSave, clearErrors, setError, setServerError),
      )}
    >
      <CourseServerError message={serverError} />
      <div className="grid gap-5 sm:grid-cols-2">
        <CourseCodeField
          duplicate={duplicateCode}
          errorMessage={errors.code?.message}
          field={register("code")}
        />
        <CourseNameField errorMessage={errors.name?.message} field={register("name")} />
        <CourseProgramField
          errorMessage={errors.programId?.message}
          field={register("programId")}
          programs={programs}
        />
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        <button
          className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          onClick={onCancel}
          type="button"
        >
          Batal
        </button>
        <button
          className="min-h-11 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:bg-teal-700"
          disabled={isSubmitting}
          type="submit"
        >
          Simpan mata kuliah
        </button>
      </div>
    </form>
  );
}
