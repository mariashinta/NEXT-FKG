"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { LecturerDto, LecturerInput } from "@/modules/master-data";
import { lecturerInputSchema } from "@/modules/master-data/schemas";
import {
  MasterDataField,
  masterDataFormActions,
  masterDataInput,
  masterDataPrimaryButton,
  masterDataSecondaryButton,
} from "../master-data-patterns";

type LecturerFormProps = {
  departments: string[];
  lecturer?: LecturerDto;
  onCancel: () => void;
  onSave: (input: LecturerInput) => Promise<void>;
  submitLabel: string;
};

export function LecturerForm({
  departments,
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
    resolver: zodResolver(lecturerInputSchema),
  });

  return (
    <form className="space-y-4" noValidate onSubmit={handleSubmit(onSave)}>
      <div className="grid gap-[13px] sm:grid-cols-2">
        <MasterDataField
          error={errors.nip?.message}
          errorId="lecturer-nip-error"
          htmlFor="lecturer-nip"
          label="NIP"
        >
          <input
            aria-describedby={errors.nip ? "lecturer-nip-error" : undefined}
            aria-invalid={Boolean(errors.nip)}
            autoComplete="off"
            className={masterDataInput}
            id="lecturer-nip"
            maxLength={30}
            {...register("nip")}
          />
        </MasterDataField>

        <MasterDataField
          error={errors.active?.message}
          errorId="lecturer-active-error"
          htmlFor="lecturer-active"
          label="Status dosen"
        >
          <select
            aria-invalid={Boolean(errors.active)}
            className={masterDataInput}
            id="lecturer-active"
            {...register("active", {
              setValueAs: (value: boolean | string) => value === true || value === "true",
            })}
          >
            <option value="true">Aktif</option>
            <option value="false">Tidak aktif</option>
          </select>
        </MasterDataField>

        <MasterDataField
          className="sm:col-span-2"
          error={errors.name?.message}
          errorId="lecturer-name-error"
          htmlFor="lecturer-name"
          label="Nama dosen"
        >
          <input
            aria-describedby={errors.name ? "lecturer-name-error" : undefined}
            aria-invalid={Boolean(errors.name)}
            autoComplete="name"
            className={masterDataInput}
            id="lecturer-name"
            maxLength={255}
            {...register("name")}
          />
        </MasterDataField>

        <MasterDataField
          className="sm:col-span-2"
          error={errors.department?.message}
          errorId="lecturer-department-error"
          htmlFor="lecturer-department"
          label="Departemen"
        >
          <input
            aria-describedby={errors.department ? "lecturer-department-error" : undefined}
            aria-invalid={Boolean(errors.department)}
            autoComplete="organization-title"
            className={masterDataInput}
            id="lecturer-department"
            list="lecturer-department-options"
            maxLength={255}
            {...register("department")}
          />
          <datalist id="lecturer-department-options">
            {departments.map((department) => (
              <option key={department} value={department} />
            ))}
          </datalist>
        </MasterDataField>
      </div>

      <div className={masterDataFormActions}>
        <button className={masterDataSecondaryButton} onClick={onCancel} type="button">
          Batal
        </button>
        <button className={masterDataPrimaryButton} disabled={isSubmitting} type="submit">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
