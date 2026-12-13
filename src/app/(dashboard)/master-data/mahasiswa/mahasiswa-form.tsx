"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { ProgramDto, StudentDto, StudentInput } from "@/modules/master-data";
import { studentInputSchema } from "@/modules/master-data/client";
import type { Result } from "@/modules/shared";
import {
  MasterDataField,
  MasterDataNotice,
  masterDataFormActions,
  masterDataInput,
  masterDataPrimaryButton,
  masterDataSecondaryButton,
} from "../master-data-patterns";
import { studentStatusOptions } from "./mahasiswa-status";

type MahasiswaFormProps = {
  student?: StudentDto;
  onCancel: () => void;
  onSave: (input: StudentInput) => Promise<Result<StudentDto>>;
  programs: ProgramDto[];
};

function initialValues(student?: StudentDto): StudentInput {
  if (student) {
    return {
      nim: student.nim,
      name: student.name,
      cohortYear: student.cohortYear,
      programId: student.programId,
      status: student.status,
      email: student.email,
      phone: student.phone,
    };
  }

  return {
    nim: "",
    name: "",
    cohortYear: new Date().getFullYear(),
    programId: "",
    status: "aktif",
    email: null,
    phone: null,
  };
}

export function MahasiswaForm({
  student,
  onCancel,
  onSave,
  programs,
}: MahasiswaFormProps): React.JSX.Element {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    formState: { errors, isSubmitting },
    clearErrors,
    handleSubmit,
    register,
    setError,
  } = useForm<StudentInput>({
    defaultValues: initialValues(student),
    resolver: zodResolver(studentInputSchema),
  });

  async function submitStudent(input: StudentInput): Promise<void> {
    setServerError(null);
    clearErrors();

    try {
      const result = await onSave(input);

      if (result.ok) return;

      if (result.error.code === "CONFLICT") {
        setError("nim", { message: result.error.message });
      } else {
        setServerError(result.error.message);
      }
    } catch {
      setServerError("Data mahasiswa belum dapat diproses. Coba lagi.");
    }
  }

  const duplicateNim = errors.nim?.message === "NIM harus unik. Gunakan NIM yang belum terdaftar.";

  return (
    <form className="space-y-4" noValidate onSubmit={handleSubmit(submitStudent)}>
      {serverError ? (
        <MasterDataNotice role="alert" tone="danger">
          {serverError}
        </MasterDataNotice>
      ) : null}
      <div className="grid gap-[13px] sm:grid-cols-2">
        <MasterDataField
          error={errors.nim?.message}
          errorId="student-nim-error"
          htmlFor="student-nim"
          label="NIM"
        >
          <input
            aria-describedby={duplicateNim ? "student-nim-hint" : undefined}
            aria-invalid={Boolean(errors.nim)}
            autoComplete="off"
            className={masterDataInput}
            id="student-nim"
            maxLength={20}
            {...register("nim")}
          />
          {duplicateNim ? (
            <p className="mt-1.5 text-[10px] leading-5 text-muted" id="student-nim-hint">
              Gunakan NIM yang belum terdaftar.
            </p>
          ) : null}
        </MasterDataField>

        <MasterDataField
          error={errors.name?.message}
          errorId="student-name-error"
          htmlFor="student-name"
          label="Nama mahasiswa"
        >
          <input
            aria-invalid={Boolean(errors.name)}
            autoComplete="off"
            className={masterDataInput}
            id="student-name"
            maxLength={255}
            {...register("name")}
          />
        </MasterDataField>

        <MasterDataField
          error={errors.cohortYear?.message}
          errorId="student-cohort-year-error"
          htmlFor="student-cohort-year"
          label="Angkatan"
        >
          <input
            aria-invalid={Boolean(errors.cohortYear)}
            className={masterDataInput}
            id="student-cohort-year"
            inputMode="numeric"
            type="number"
            {...register("cohortYear", { valueAsNumber: true })}
          />
        </MasterDataField>

        <MasterDataField
          error={errors.programId?.message}
          errorId="student-program-error"
          htmlFor="student-program"
          label="Program Studi"
        >
          <select
            aria-invalid={Boolean(errors.programId)}
            className={masterDataInput}
            id="student-program"
            {...register("programId")}
          >
            <option value="">Pilih Program Studi</option>
            {programs.map((program) => (
              <option key={program.id} value={program.id}>
                {program.name}
              </option>
            ))}
          </select>
          {programs.length === 0 ? (
            <p className="mt-1.5 text-[10px] leading-5 text-[#815a20]">
              Tambahkan Program Studi sebelum membuat mahasiswa.
            </p>
          ) : null}
        </MasterDataField>

        <MasterDataField htmlFor="student-status" errorId="student-status-error" label="Status">
          <select className={masterDataInput} id="student-status" {...register("status")}>
            {studentStatusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </MasterDataField>
      </div>

      <div className={masterDataFormActions}>
        <button className={masterDataSecondaryButton} onClick={onCancel} type="button">
          Batal
        </button>
        <button className={masterDataPrimaryButton} disabled={isSubmitting} type="submit">
          Simpan mahasiswa
        </button>
      </div>
    </form>
  );
}
