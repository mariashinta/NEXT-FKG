"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { ApiError, Result } from "@/modules/shared";
import type { ProgramDto, ProgramInput } from "@/modules/master-data";
import { programInputSchema } from "@/modules/master-data/schemas";
import type { UseFormClearErrors, UseFormSetError } from "react-hook-form";

type ProgramStudiFormProps = {
  program?: ProgramDto;
  onCancel: () => void;
  onSave: (input: ProgramInput) => Promise<Result<ProgramDto>>;
};

type ProgramFieldProps = {
  children: ReactNode;
  className?: string;
  errorId: string;
  errorMessage?: string;
  htmlFor: string;
  label: string;
};

function ProgramField({
  children,
  className,
  errorId,
  errorMessage,
  htmlFor,
  label,
}: ProgramFieldProps): React.JSX.Element {
  return (
    <div className={className}>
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

type ProgramFieldName = "code" | "name" | "level" | "defaultCapacity";

function initialValues(program?: ProgramDto): Partial<ProgramInput> {
  if (!program) return { code: "", name: "" };

  return {
    code: program.code,
    name: program.name,
    level: program.level,
    defaultCapacity: program.defaultCapacity,
  };
}

function isProgramField(field: string): field is ProgramFieldName {
  return field === "code" || field === "name" || field === "level" || field === "defaultCapacity";
}

function setProgramErrorFields(error: ApiError, setError: UseFormSetError<ProgramInput>): void {
  if (error.code === "CONFLICT") setError("code", { message: error.message });

  for (const issue of error.issues ?? []) {
    const field = issue.field ?? "";

    if (isProgramField(field)) setError(field, { message: issue.message });
  }
}

async function submitProgram(
  input: ProgramInput,
  onSave: ProgramStudiFormProps["onSave"],
  clearErrors: UseFormClearErrors<ProgramInput>,
  setError: UseFormSetError<ProgramInput>,
  setServerError: (message: string | null) => void,
): Promise<void> {
  setServerError(null);
  clearErrors();

  try {
    const result = await onSave(input);

    if (result.ok) return;

    setServerError(result.error.code === "CONFLICT" ? null : result.error.message);
    setProgramErrorFields(result.error, setError);
  } catch {
    setServerError("Data program studi belum dapat diproses. Coba lagi.");
  }
}

export function ProgramStudiForm({
  program,
  onCancel,
  onSave,
}: ProgramStudiFormProps): React.JSX.Element {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    formState: { errors, isSubmitting },
    clearErrors,
    handleSubmit,
    register,
    setError,
  } = useForm<ProgramInput>({
    defaultValues: initialValues(program),
    resolver: zodResolver(programInputSchema),
  });

  return (
    <form
      className="space-y-5 px-6 py-5"
      noValidate
      onSubmit={handleSubmit((input) =>
        submitProgram(input, onSave, clearErrors, setError, setServerError),
      )}
    >
      {serverError ? (
        <p
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          role="alert"
        >
          {serverError}
        </p>
      ) : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <ProgramField
          errorId="program-code-error"
          errorMessage={errors.code?.message}
          htmlFor="program-code"
          label="Kode"
        >
          <input
            aria-describedby={errors.code ? "program-code-error" : undefined}
            aria-invalid={Boolean(errors.code)}
            autoComplete="off"
            className={inputClassName}
            id="program-code"
            maxLength={50}
            {...register("code")}
          />
        </ProgramField>

        <ProgramField
          errorId="program-level-error"
          errorMessage={errors.level?.message}
          htmlFor="program-level"
          label="Jenjang"
        >
          <select
            aria-describedby={errors.level ? "program-level-error" : undefined}
            aria-invalid={Boolean(errors.level)}
            className={inputClassName}
            id="program-level"
            {...register("level")}
          >
            <option value="">Pilih jenjang</option>
            <option value="PPDGS">PPDGS</option>
            <option value="S2">S2</option>
            <option value="S3">S3</option>
          </select>
        </ProgramField>

        <ProgramField
          className="sm:col-span-2"
          errorId="program-name-error"
          errorMessage={errors.name?.message}
          htmlFor="program-name"
          label="Nama program studi"
        >
          <input
            aria-describedby={errors.name ? "program-name-error" : undefined}
            aria-invalid={Boolean(errors.name)}
            autoComplete="off"
            className={inputClassName}
            id="program-name"
            maxLength={255}
            {...register("name")}
          />
        </ProgramField>

        <ProgramField
          errorId="program-capacity-error"
          errorMessage={errors.defaultCapacity?.message}
          htmlFor="program-capacity"
          label="Kapasitas"
        >
          <input
            aria-describedby={errors.defaultCapacity ? "program-capacity-error" : undefined}
            aria-invalid={Boolean(errors.defaultCapacity)}
            className={inputClassName}
            id="program-capacity"
            min={1}
            step={1}
            type="number"
            {...register("defaultCapacity", { valueAsNumber: true })}
          />
        </ProgramField>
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
          Simpan program studi
        </button>
      </div>
    </form>
  );
}
