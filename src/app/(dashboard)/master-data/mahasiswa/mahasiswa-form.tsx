"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { ProgramDto, StudentDto, StudentInput } from "@/modules/master-data";
import { studentInputSchema } from "@/modules/master-data/client";
import type { Result } from "@/modules/shared";

type MahasiswaFormProps = {
  student?: StudentDto;
  onCancel: () => void;
  onSave: (input: StudentInput) => Promise<Result<StudentDto>>;
  programs: ProgramDto[];
};

const inputClassName =
  "mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950 outline-none transition focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 aria-[invalid=true]:border-rose-500";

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
    <form className="space-y-5 px-6 py-5" noValidate onSubmit={handleSubmit(submitStudent)}>
      {serverError ? (
        <p
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          role="alert"
        >
          {serverError}
        </p>
      ) : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-semibold text-slate-800" htmlFor="student-nim">
            NIM
          </label>
          <input
            aria-describedby={duplicateNim ? "student-nim-hint" : undefined}
            aria-invalid={Boolean(errors.nim)}
            autoComplete="off"
            className={inputClassName}
            id="student-nim"
            maxLength={20}
            {...register("nim")}
          />
          {errors.nim ? (
            <p className="mt-1.5 text-sm text-rose-700" role="alert">
              {errors.nim.message}
            </p>
          ) : null}
          {duplicateNim ? (
            <p className="mt-1.5 text-xs leading-5 text-slate-600" id="student-nim-hint">
              Gunakan NIM yang belum terdaftar.
            </p>
          ) : null}
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-800" htmlFor="student-name">
            Nama mahasiswa
          </label>
          <input
            aria-invalid={Boolean(errors.name)}
            autoComplete="off"
            className={inputClassName}
            id="student-name"
            maxLength={255}
            {...register("name")}
          />
          {errors.name ? (
            <p className="mt-1.5 text-sm text-rose-700" role="alert">
              {errors.name.message}
            </p>
          ) : null}
        </div>
        <div>
          <label
            className="block text-sm font-semibold text-slate-800"
            htmlFor="student-cohort-year"
          >
            Angkatan
          </label>
          <input
            aria-invalid={Boolean(errors.cohortYear)}
            className={inputClassName}
            id="student-cohort-year"
            inputMode="numeric"
            type="number"
            {...register("cohortYear", { valueAsNumber: true })}
          />
          {errors.cohortYear ? (
            <p className="mt-1.5 text-sm text-rose-700" role="alert">
              {errors.cohortYear.message}
            </p>
          ) : null}
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-800" htmlFor="student-program">
            Program Studi
          </label>
          <select
            aria-invalid={Boolean(errors.programId)}
            className={inputClassName}
            id="student-program"
            {...register("programId")}
          >
            <option value="">Pilih Program Studi</option>
            {programs.map((program) => (
              <option key={program.id} value={program.id}>
                {program.code} — {program.name}
              </option>
            ))}
          </select>
          {errors.programId ? (
            <p className="mt-1.5 text-sm text-rose-700" role="alert">
              {errors.programId.message}
            </p>
          ) : null}
          {programs.length === 0 ? (
            <p className="mt-1.5 text-xs text-amber-800">
              Tambahkan Program Studi sebelum membuat mahasiswa.
            </p>
          ) : null}
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-800" htmlFor="student-status">
            Status
          </label>
          <select className={inputClassName} id="student-status" {...register("status")}>
            <option value="aktif">Aktif</option>
            <option value="cuti">Cuti</option>
            <option value="lulus">Lulus</option>
            <option value="mengundurkan_diri">Mengundurkan diri</option>
          </select>
        </div>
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
          Simpan mahasiswa
        </button>
      </div>
    </form>
  );
}
