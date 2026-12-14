"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import type { ProgramDto, ProgramInput } from "@/modules/master-data";
import { programInputSchema } from "@/modules/master-data/schemas";
import {
  MasterDataField,
  masterDataFormActions,
  masterDataInput,
  masterDataPrimaryButton,
  masterDataSecondaryButton,
} from "../master-data-patterns";

type ProgramStudiFormProps = {
  program?: ProgramDto;
  onCancel: () => void;
  onSave: (input: ProgramInput) => Promise<void>;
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
    <MasterDataField
      className={className}
      error={errorMessage}
      errorId={errorId}
      htmlFor={htmlFor}
      label={label}
    >
      {children}
    </MasterDataField>
  );
}

export function ProgramStudiForm({
  program,
  onCancel,
  onSave,
}: ProgramStudiFormProps): React.JSX.Element {
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<ProgramInput>({
    defaultValues: program
      ? {
          code: program.code,
          name: program.name,
          level: program.level,
          defaultCapacity: program.defaultCapacity,
        }
      : { code: "", name: "" },
    mode: "onBlur",
    resolver: zodResolver(programInputSchema),
  });

  return (
    <form className="space-y-4" noValidate onSubmit={handleSubmit(onSave)}>
      <div className="grid gap-[13px] sm:grid-cols-2">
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
            className={masterDataInput}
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
            className={masterDataInput}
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
            className={masterDataInput}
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
            className={masterDataInput}
            id="program-capacity"
            min={1}
            step={1}
            type="number"
            {...register("defaultCapacity", { valueAsNumber: true })}
          />
        </ProgramField>
      </div>

      <div className={masterDataFormActions}>
        <button className={masterDataSecondaryButton} onClick={onCancel} type="button">
          Batal
        </button>
        <button className={masterDataPrimaryButton} disabled={isSubmitting} type="submit">
          Simpan program studi
        </button>
      </div>
    </form>
  );
}
