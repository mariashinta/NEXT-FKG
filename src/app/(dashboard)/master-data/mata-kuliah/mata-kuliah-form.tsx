"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { ApiError, Result } from "@/modules/shared";
import type { CourseDto, CourseInput, ProgramDto } from "@/modules/master-data";
import { courseInputSchema } from "@/modules/master-data/course-schemas";
import type { UseFormClearErrors, UseFormRegisterReturn, UseFormSetError } from "react-hook-form";
import {
  MasterDataField,
  MasterDataNotice,
  masterDataFormActions,
  masterDataInput,
  masterDataPrimaryButton,
  masterDataSecondaryButton,
} from "../master-data-patterns";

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
    <MasterDataField error={errorMessage} errorId={errorId} htmlFor={htmlFor} label={label}>
      {children}
    </MasterDataField>
  );
}

function CourseServerError({ message }: { message: string | null }): React.JSX.Element | null {
  if (!message) return null;

  return (
    <MasterDataNotice role="alert" tone="danger">
      {message}
    </MasterDataNotice>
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
        className={masterDataInput}
        id="course-code"
        maxLength={50}
        {...field}
      />
      {duplicate ? (
        <p className="mt-1.5 text-[10px] leading-5 text-[#506174]" id="course-code-hint">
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
        className={masterDataInput}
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
        className={masterDataInput}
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
        <p className="mt-1.5 text-[10px] leading-5 text-warn">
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
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit((input) =>
        submitCourse(input, onSave, clearErrors, setError, setServerError),
      )}
    >
      <CourseServerError message={serverError} />
      <div className="grid gap-[13px] sm:grid-cols-2">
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

      <div className={masterDataFormActions}>
        <button className={masterDataSecondaryButton} onClick={onCancel} type="button">
          Batal
        </button>
        <button className={masterDataPrimaryButton} disabled={isSubmitting} type="submit">
          Simpan mata kuliah
        </button>
      </div>
    </form>
  );
}
