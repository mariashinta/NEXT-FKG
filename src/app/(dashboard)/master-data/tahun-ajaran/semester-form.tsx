"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useState } from "react";
import type { UseFormRegister, UseFormSetValue } from "react-hook-form";
import type { SemesterDto, SemesterInput } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { semesterInputSchema } from "@/modules/master-data/browser";

type SemesterFormProps = {
  semester?: SemesterDto;
  onCancel: () => void;
  onSave: (input: SemesterInput) => Promise<Result<SemesterDto>>;
};

type SemesterFieldProps = {
  register: UseFormRegister<SemesterInput>;
  error?: string;
};

const inputClassName =
  "mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950 outline-none transition focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 aria-[invalid=true]:border-rose-500";

function initialFormValues(semester?: SemesterDto): SemesterInput {
  return {
    startYear: semester?.startYear ?? 2026,
    endYear: semester?.endYear ?? 2027,
    term: semester?.term ?? "Ganjil",
    active: semester?.active ?? false,
  };
}

function FieldError({ error, id }: { error?: string; id?: string }): React.JSX.Element | null {
  if (!error) return null;

  return (
    <p className="mt-1.5 text-sm font-medium text-rose-700" id={id} role="alert">
      {error}
    </p>
  );
}

function StartYearField({
  register,
  error,
  setValue,
}: SemesterFieldProps & { setValue: UseFormSetValue<SemesterInput> }): React.JSX.Element {
  const startYearField = register("startYear", { valueAsNumber: true });

  return (
    <div>
      <label className="block text-sm font-semibold text-slate-800" htmlFor="semester-start-year">
        Tahun mulai
      </label>
      <input
        aria-describedby={error ? "semester-start-year-error" : undefined}
        aria-invalid={Boolean(error)}
        className={inputClassName}
        id="semester-start-year"
        max={2_147_483_646}
        min={1}
        step={1}
        type="number"
        {...startYearField}
        onChange={(event) => {
          startYearField.onChange(event);
          setValue("endYear", Number(event.currentTarget.value) + 1, { shouldValidate: true });
        }}
      />
      <FieldError error={error} id="semester-start-year-error" />
    </div>
  );
}

function EndYearField({ register, error }: SemesterFieldProps): React.JSX.Element {
  return (
    <div>
      <label className="block text-sm font-semibold text-slate-800" htmlFor="semester-end-year">
        Tahun selesai
      </label>
      <input
        aria-describedby={error ? "semester-end-year-error" : undefined}
        aria-invalid={Boolean(error)}
        aria-label="Tahun selesai"
        className={`${inputClassName} bg-slate-50 text-slate-600`}
        id="semester-end-year"
        readOnly
        type="number"
        {...register("endYear", { valueAsNumber: true })}
      />
      <FieldError error={error} id="semester-end-year-error" />
    </div>
  );
}

function TermField({ register, error }: SemesterFieldProps): React.JSX.Element {
  return (
    <div>
      <label className="block text-sm font-semibold text-slate-800" htmlFor="semester-term">
        Tipe semester
      </label>
      <select
        aria-describedby={error ? "semester-term-error" : undefined}
        aria-invalid={Boolean(error)}
        className={inputClassName}
        id="semester-term"
        {...register("term")}
      >
        <option value="Ganjil">Ganjil</option>
        <option value="Genap">Genap</option>
      </select>
      <FieldError error={error} id="semester-term-error" />
    </div>
  );
}

function InitialStatusField({
  register,
  semester,
}: {
  register: UseFormRegister<SemesterInput>;
  semester?: SemesterDto;
}): React.JSX.Element {
  return (
    <div>
      <label className="block text-sm font-semibold text-slate-800" htmlFor="semester-active">
        Status awal
      </label>
      <select
        className={`${inputClassName} disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500`}
        disabled={Boolean(semester)}
        id="semester-active"
        {...register("active", { setValueAs: (value: string) => value === "true" })}
      >
        <option value="false">Tidak Aktif</option>
        <option value="true">Aktif</option>
      </select>
      {semester ? (
        <p className="mt-1.5 text-xs leading-5 text-slate-500">
          Ubah status melalui tombol aktivasi pada daftar semester.
        </p>
      ) : null}
    </div>
  );
}

function SemesterFields({
  errors,
  register,
  semester,
  setValue,
}: {
  errors: Record<"startYear" | "endYear" | "term", string | undefined>;
  register: UseFormRegister<SemesterInput>;
  semester?: SemesterDto;
  setValue: UseFormSetValue<SemesterInput>;
}): React.JSX.Element {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <StartYearField error={errors.startYear} register={register} setValue={setValue} />
      <EndYearField error={errors.endYear} register={register} />
      <TermField error={errors.term} register={register} />
      <InitialStatusField register={register} semester={semester} />
    </div>
  );
}

export function SemesterForm({ semester, onCancel, onSave }: SemesterFormProps): React.JSX.Element {
  const [saveError, setSaveError] = useState<string>();

  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    setValue,
  } = useForm<SemesterInput>({
    defaultValues: initialFormValues(semester),
    resolver: zodResolver(semesterInputSchema),
  });

  const fieldErrors = {
    startYear: errors.startYear?.message,
    endYear: errors.endYear?.message,
    term: errors.term?.message,
  };

  async function save(input: SemesterInput): Promise<void> {
    setSaveError(undefined);
    const result = await onSave(input);

    if (!result.ok) setSaveError(result.error.message);
  }

  function clearSaveError(): void {
    if (saveError) setSaveError(undefined);
  }

  return (
    <form
      className="space-y-5 px-6 py-5"
      noValidate
      onChange={clearSaveError}
      onSubmit={handleSubmit(save)}
    >
      {saveError ? (
        <p
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          role="alert"
        >
          {saveError}
        </p>
      ) : null}
      <SemesterFields
        errors={fieldErrors}
        register={register}
        semester={semester}
        setValue={setValue}
      />
      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
        <button
          className="min-h-10 rounded-lg px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          onClick={onCancel}
          type="button"
        >
          Batal
        </button>
        <button
          className="min-h-10 rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          Simpan semester
        </button>
      </div>
    </form>
  );
}
