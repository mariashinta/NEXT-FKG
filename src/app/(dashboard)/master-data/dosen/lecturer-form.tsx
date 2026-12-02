"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { LecturerDto, LecturerInput } from "@/modules/master-data";
import { lecturerInputSchema } from "@/modules/master-data/schemas";

type LecturerFormProps = {
  lecturer?: LecturerDto;
  onCancel: () => void;
  onSave: (input: LecturerInput) => Promise<void>;
  submitLabel: string;
};

const inputClassName =
  "mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950 outline-none transition focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 aria-[invalid=true]:border-rose-500";

export function LecturerForm({
  lecturer,
  onCancel,
  onSave,
  submitLabel,
}: LecturerFormProps): React.JSX.Element {
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<LecturerInput>({
    defaultValues: lecturer
      ? {
          nip: lecturer.nip,
          name: lecturer.name,
          department: lecturer.department,
          active: lecturer.active,
        }
      : { nip: "", name: "", department: "", active: true },
    mode: "onBlur",
    resolver: zodResolver(lecturerInputSchema),
  });

  return (
    <form className="space-y-5 px-6 py-5" noValidate onSubmit={handleSubmit(onSave)}>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-semibold text-slate-800" htmlFor="lecturer-nip">
            NIP
          </label>
          <input
            aria-describedby={errors.nip ? "lecturer-nip-error" : undefined}
            aria-invalid={Boolean(errors.nip)}
            autoComplete="off"
            className={inputClassName}
            id="lecturer-nip"
            maxLength={30}
            {...register("nip")}
          />
          {errors.nip ? (
            <p
              className="mt-1.5 text-sm font-medium text-rose-700"
              id="lecturer-nip-error"
              role="alert"
            >
              {errors.nip.message}
            </p>
          ) : null}
        </div>
        <div>
          <label
            className="block text-sm font-semibold text-slate-800"
            htmlFor="lecturer-department"
          >
            Departemen
          </label>
          <input
            aria-describedby={errors.department ? "lecturer-department-error" : undefined}
            aria-invalid={Boolean(errors.department)}
            autoComplete="organization-title"
            className={inputClassName}
            id="lecturer-department"
            maxLength={255}
            {...register("department")}
          />
          {errors.department ? (
            <p
              className="mt-1.5 text-sm font-medium text-rose-700"
              id="lecturer-department-error"
              role="alert"
            >
              {errors.department.message}
            </p>
          ) : null}
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-semibold text-slate-800" htmlFor="lecturer-name">
            Nama dosen
          </label>
          <input
            aria-describedby={errors.name ? "lecturer-name-error" : undefined}
            aria-invalid={Boolean(errors.name)}
            autoComplete="name"
            className={inputClassName}
            id="lecturer-name"
            maxLength={255}
            {...register("name")}
          />
          {errors.name ? (
            <p
              className="mt-1.5 text-sm font-medium text-rose-700"
              id="lecturer-name-error"
              role="alert"
            >
              {errors.name.message}
            </p>
          ) : null}
        </div>
        {lecturer ? (
          <div className="sm:col-span-2">
            <label className="block text-sm font-semibold text-slate-800" htmlFor="lecturer-active">
              Status dosen
            </label>
            <select
              className={inputClassName}
              id="lecturer-active"
              {...register("active", {
                setValueAs: (value: boolean | string) => value === true || value === "true",
              })}
            >
              <option value="true">Aktif</option>
              <option value="false">Tidak aktif</option>
            </select>
          </div>
        ) : null}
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
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
