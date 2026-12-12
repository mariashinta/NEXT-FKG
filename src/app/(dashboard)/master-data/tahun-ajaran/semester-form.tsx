"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useState } from "react";
import type { UseFormRegister, UseFormSetValue } from "react-hook-form";
import type { SemesterDto, SemesterInput } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { semesterInputSchema } from "@/modules/master-data/browser";
import {
  MasterDataField,
  masterDataFormActions,
  masterDataInput,
  masterDataPrimaryButton,
  masterDataSecondaryButton,
} from "../master-data-patterns";

type SemesterFormProps = {
  semester?: SemesterDto;
  onCancel: () => void;
  onSave: (input: SemesterInput) => Promise<Result<SemesterDto>>;
};

type SemesterFieldProps = {
  register: UseFormRegister<SemesterInput>;
  error?: string;
};

function initialFormValues(semester?: SemesterDto): SemesterInput {
  return {
    startYear: semester?.startYear ?? 2026,
    endYear: semester?.endYear ?? 2027,
    term: semester?.term ?? "Ganjil",
    active: semester?.active ?? false,
  };
}

function StartYearField({
  register,
  error,
  setValue,
}: SemesterFieldProps & { setValue: UseFormSetValue<SemesterInput> }): React.JSX.Element {
  const startYearField = register("startYear", { valueAsNumber: true });

  return (
    <MasterDataField
      error={error}
      errorId="semester-start-year-error"
      htmlFor="semester-start-year"
      label="Tahun mulai"
    >
      <input
        aria-describedby={error ? "semester-start-year-error" : undefined}
        aria-invalid={Boolean(error)}
        className={masterDataInput}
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
    </MasterDataField>
  );
}

function EndYearField({ register, error }: SemesterFieldProps): React.JSX.Element {
  return (
    <MasterDataField
      error={error}
      errorId="semester-end-year-error"
      htmlFor="semester-end-year"
      label="Tahun selesai"
    >
      <input
        aria-describedby={error ? "semester-end-year-error" : undefined}
        aria-invalid={Boolean(error)}
        aria-label="Tahun selesai"
        className={`${masterDataInput} bg-[#f8fafb] text-[#506174]`}
        id="semester-end-year"
        readOnly
        type="number"
        {...register("endYear", { valueAsNumber: true })}
      />
    </MasterDataField>
  );
}

function TermField({ register, error }: SemesterFieldProps): React.JSX.Element {
  return (
    <MasterDataField
      error={error}
      errorId="semester-term-error"
      htmlFor="semester-term"
      label="Tipe semester"
    >
      <select
        aria-describedby={error ? "semester-term-error" : undefined}
        aria-invalid={Boolean(error)}
        className={masterDataInput}
        id="semester-term"
        {...register("term")}
      >
        <option value="Ganjil">Ganjil</option>
        <option value="Genap">Genap</option>
      </select>
    </MasterDataField>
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
    <MasterDataField errorId="semester-active-hint" htmlFor="semester-active" label="Status awal">
      <select
        className={`${masterDataInput} disabled:cursor-not-allowed disabled:bg-[#f8fafb] disabled:text-[#506174]`}
        disabled={Boolean(semester)}
        id="semester-active"
        {...register("active", { setValueAs: (value: string) => value === "true" })}
      >
        <option value="false">Nonaktif</option>
        <option value="true">Aktif</option>
      </select>
      {semester ? (
        <p className="mt-1.5 text-[10px] leading-5 text-muted">
          Ubah status melalui tombol aktivasi pada daftar semester.
        </p>
      ) : null}
    </MasterDataField>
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
    <div className="grid gap-[13px] sm:grid-cols-2">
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
    <form className="space-y-4" noValidate onChange={clearSaveError} onSubmit={handleSubmit(save)}>
      {saveError ? (
        <p
          className="rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] font-medium leading-[1.5] text-danger"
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
      <div className={masterDataFormActions}>
        <button className={masterDataSecondaryButton} onClick={onCancel} type="button">
          Batal
        </button>
        <button className={masterDataPrimaryButton} disabled={isSubmitting} type="submit">
          Simpan semester
        </button>
      </div>
    </form>
  );
}
