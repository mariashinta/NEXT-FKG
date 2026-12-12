import type { UseFormRegister } from "react-hook-form";
import type { ClassContext, ClassInput } from "@/modules/classes";
import { makeClassName } from "@/modules/classes/client";
import type { ClassCreationOptions } from "@/modules/master-data";
import {
  classFieldLabel,
  classFormError,
  classInput,
  classSecondaryButton,
} from "./class-patterns";

type FieldErrorProps = {
  id: string;
  message?: string;
};

function FieldError({ id, message }: FieldErrorProps): React.JSX.Element | null {
  if (!message) return null;

  return (
    <p className={`mt-1.5 ${classFormError}`} id={id} role="alert">
      {message}
    </p>
  );
}

type SemesterFieldProps = {
  options: ClassCreationOptions;
  classItem?: ClassContext;
  register: UseFormRegister<ClassInput>;
  error?: string;
};

export function SemesterField({
  options,
  classItem,
  register,
  error,
}: SemesterFieldProps): React.JSX.Element {
  if (classItem) {
    return (
      <div>
        <span className={`block ${classFieldLabel}`}>Semester</span>
        <input type="hidden" {...register("semesterId")} />
        <p className="mt-1.5 text-[11px] text-ink">
          {classItem.semester.term} {classItem.semester.startYear}/{classItem.semester.endYear}
        </p>
      </div>
    );
  }

  return (
    <div>
      <label className={`block ${classFieldLabel}`} htmlFor="class-semester">
        Semester
      </label>
      <select
        aria-describedby={error ? "class-semester-error" : undefined}
        aria-invalid={Boolean(error)}
        className={classInput}
        id="class-semester"
        {...register("semesterId")}
      >
        <option value="">Pilih semester aktif</option>
        {options.semesters.map((semester) => (
          <option key={semester.id} value={semester.id}>
            {semester.term} {semester.startYear}/{semester.endYear}
          </option>
        ))}
      </select>
      <FieldError id="class-semester-error" message={error} />
    </div>
  );
}

type ProgramFieldProps = {
  options: ClassCreationOptions;
  register: UseFormRegister<ClassInput>;
  error?: string;
  onChange: (programId: string) => void;
};

export function ProgramField({
  options,
  register,
  error,
  onChange,
}: ProgramFieldProps): React.JSX.Element {
  return (
    <div>
      <label className={`block ${classFieldLabel}`} htmlFor="class-program">
        Program Studi
      </label>
      <select
        aria-describedby={error ? "class-program-error" : undefined}
        aria-invalid={Boolean(error)}
        className={classInput}
        id="class-program"
        {...register("programId", {
          onChange: (event) => onChange(event.currentTarget.value),
        })}
      >
        <option value="">Pilih Program Studi</option>
        {options.programs.map((candidate) => (
          <option key={candidate.id} value={candidate.id}>
            {candidate.code} — {candidate.name}
          </option>
        ))}
      </select>
      <FieldError id="class-program-error" message={error} />
      {options.programs.length === 0 ? (
        <p className="mt-1.5 text-[10px] leading-4 text-warn">
          Tambahkan Program Studi sebelum membuat kelas.
        </p>
      ) : null}
    </div>
  );
}

type CourseFieldProps = {
  courses: ClassCreationOptions["courses"];
  courseId: string;
  programId: string;
  register: UseFormRegister<ClassInput>;
  error?: string;
  isLoading: boolean;
  loadError?: string;
  onRetry: () => void;
};

export function CourseField({
  courses,
  courseId,
  programId,
  register,
  error,
  isLoading,
  loadError,
  onRetry,
}: CourseFieldProps): React.JSX.Element {
  return (
    <div>
      <label className={`block ${classFieldLabel}`} htmlFor="class-course">
        Mata Kuliah
      </label>
      <select
        aria-describedby={error ? "class-course-error" : undefined}
        aria-invalid={Boolean(error)}
        className={classInput}
        disabled={!programId || isLoading || Boolean(loadError)}
        id="class-course"
        {...register("courseId")}
        value={courseId}
      >
        <option value="">Pilih Mata Kuliah</option>
        {courses.map((course) => (
          <option key={course.id} value={course.id}>
            {course.code} — {course.name}
          </option>
        ))}
      </select>
      <FieldError id="class-course-error" message={error} />
      {isLoading ? (
        <p className="mt-1.5 text-[10px] leading-4 text-muted" role="status">
          Memuat Mata Kuliah…
        </p>
      ) : null}
      {loadError ? (
        <p
          className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] leading-4 text-danger"
          role="alert"
        >
          <span>{loadError}</span>
          <button
            className={`${classSecondaryButton} min-h-8 px-2 text-[10px]`}
            onClick={onRetry}
            type="button"
          >
            Coba lagi
          </button>
        </p>
      ) : null}
      {programId && !isLoading && !loadError && courses.length === 0 ? (
        <p className="mt-1.5 text-[10px] leading-4 text-warn">
          Belum ada Mata Kuliah untuk Program Studi ini.
        </p>
      ) : null}
    </div>
  );
}

type CohortYearFieldProps = {
  register: UseFormRegister<ClassInput>;
  error?: string;
};

export function CohortYearField({ register, error }: CohortYearFieldProps): React.JSX.Element {
  return (
    <div>
      <label className={`block ${classFieldLabel}`} htmlFor="class-cohort-year">
        Tahun Angkatan
      </label>
      <select
        aria-describedby={error ? "class-cohort-year-error" : undefined}
        aria-invalid={Boolean(error)}
        className={classInput}
        id="class-cohort-year"
        {...register("cohortYear", { valueAsNumber: true })}
      >
        <option value="0">Pilih tahun angkatan</option>
        {Array.from({ length: 31 }, (_, index) => 2010 + index).map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>
      <p className="mt-1.5 text-[10px] leading-4 text-muted">
        Pilih tahun angkatan mahasiswa (2010–2040).
      </p>
      <FieldError id="class-cohort-year-error" message={error} />
    </div>
  );
}

type ClassFormHeadingProps = {
  isEditing: boolean;
};

export function ClassFormHeading({ isEditing }: ClassFormHeadingProps): React.JSX.Element {
  return (
    <header className="px-[21px] pb-[17px] pt-[21px]">
      <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-blue">
        Informasi kelas
      </p>
      <h2
        className="mt-1.5 font-heading text-lg font-extrabold leading-[1.3] tracking-[-0.4px] text-ink"
        id="class-form-title"
      >
        {isEditing ? "Ubah informasi kelas" : "Tambah kelas"}
      </h2>
      <p className="mt-1 text-[11px] leading-5 text-muted">
        Pilih semester aktif, Program Studi, Mata Kuliah, dan Tahun Angkatan.
      </p>
    </header>
  );
}

type NoActiveSemesterNoticeProps = {
  show: boolean;
};

export function NoActiveSemesterNotice({
  show,
}: NoActiveSemesterNoticeProps): React.JSX.Element | null {
  if (!show) return null;

  return (
    <p
      className="rounded-[9px] border border-warn/25 bg-warn-soft px-[13px] py-[11px] text-[11px] leading-5 text-[#815a20]"
      role="alert"
    >
      Belum ada semester aktif. Aktifkan semester terlebih dahulu.
    </p>
  );
}

type ClassNamePreviewProps = {
  program?: ClassCreationOptions["programs"][number];
  cohortYear: number;
};

export function ClassNamePreview({
  program,
  cohortYear,
}: ClassNamePreviewProps): React.JSX.Element {
  const name =
    program && cohortYear >= 1000 && cohortYear <= 9999
      ? makeClassName(program, cohortYear)
      : "Pilih Program Studi dan Tahun Angkatan untuk melihat nama kelas.";

  return (
    <div>
      <label className={`block ${classFieldLabel}`} htmlFor="class-name-preview">
        Nama Kelas
      </label>
      <input
        className={`${classInput} bg-[#f8fafb] font-semibold`}
        id="class-name-preview"
        readOnly
        value={name}
      />
    </div>
  );
}
