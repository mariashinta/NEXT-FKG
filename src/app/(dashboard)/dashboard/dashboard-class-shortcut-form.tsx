"use client";

import type {
  ClassPickerClass,
  ClassPickerCourseOption,
  ClassPickerProgramOption,
} from "@/modules/classes";
import type { SemesterDto } from "@/modules/master-data";
import { ClassShortcutCombobox } from "./dashboard-class-shortcut-combobox";
import { formatSemesterLabel } from "./dashboard-class-shortcut-types";

const fieldClassName =
  "w-full rounded-lg border border-[#dce4eb] bg-white px-2.5 py-2 text-[11px] font-normal text-ink outline-none focus:border-[#77a9cc] focus:shadow-[0_0_0_3px_#e8f3fa] disabled:bg-[#f7f9fb]";

const labelClassName = "grid gap-1.5 text-[10px] font-bold text-[#506174]";

type SemesterFieldProps = {
  disabled: boolean;
  onChange(value: string): void;
  semesters: SemesterDto[];
  value: string;
};

function SemesterField({
  disabled,
  onChange,
  semesters,
  value,
}: SemesterFieldProps): React.JSX.Element {
  return (
    <label className={labelClassName}>
      Semester
      <select
        className={fieldClassName}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.value)}
        value={value}
      >
        <option value="">Pilih semester</option>
        {semesters.map((semester) => (
          <option key={semester.id} value={semester.id}>
            {formatSemesterLabel(semester)}
            {semester.active ? " (aktif)" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

type ProgramFieldProps = {
  disabled: boolean;
  onChange(value: string): void;
  programs: ClassPickerProgramOption[];
  value: string;
};

function ProgramField({
  disabled,
  onChange,
  programs,
  value,
}: ProgramFieldProps): React.JSX.Element {
  return (
    <label className={labelClassName}>
      Program studi
      <select
        className={fieldClassName}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.value)}
        value={value}
      >
        <option value="">Semua program studi</option>
        {programs.map((program) => (
          <option key={program.id} value={program.id}>
            {program.code} — {program.name}
          </option>
        ))}
      </select>
    </label>
  );
}

type CourseFieldProps = {
  courses: ClassPickerCourseOption[];
  disabled: boolean;
  onChange(value: string): void;
  value: string;
};

function CourseField({ courses, disabled, onChange, value }: CourseFieldProps): React.JSX.Element {
  return (
    <label className={labelClassName}>
      Mata kuliah
      <select
        className={fieldClassName}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.value)}
        value={value}
      >
        <option value="">Semua mata kuliah</option>
        {courses.map((course) => (
          <option key={course.id} value={course.id}>
            {course.name} · {course.code}
          </option>
        ))}
      </select>
    </label>
  );
}

type FeedbackProps = {
  initialError: string | null;
  loadError: string | null;
  onRetry(): void;
  status: string;
};

function ShortcutFeedback({
  initialError,
  loadError,
  onRetry,
  status,
}: FeedbackProps): React.JSX.Element {
  return (
    <>
      {loadError && !initialError ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
          role="alert"
        >
          <span>{loadError}</span>
          <button
            className="rounded-md border border-danger/30 bg-white px-2.5 py-1 text-[10px] font-bold text-danger hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
            onClick={onRetry}
            type="button"
          >
            Coba lagi
          </button>
        </div>
      ) : null}

      <p className="min-h-4 text-[9px] text-muted" id="class-shortcut-status" role="status">
        {status}
      </p>
    </>
  );
}

type ActionsProps = {
  disabled: boolean;
  onCancel(): void;
};

function ShortcutActions({ disabled, onCancel }: ActionsProps): React.JSX.Element {
  return (
    <footer className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
      <button
        className="min-h-10 rounded-lg border border-line bg-white px-3 text-[11px] font-bold text-navy transition hover:bg-[#f7fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
        onClick={onCancel}
        type="button"
      >
        Batal
      </button>
      <button
        className="min-h-10 rounded-lg border border-navy bg-navy px-3 text-[11px] font-bold text-white shadow-[0_4px_10px_rgba(24,58,92,0.14)] transition hover:bg-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-50"
        disabled={disabled}
        type="submit"
      >
        Buka tab
      </button>
    </footer>
  );
}

type ClassShortcutFormProps = {
  activeIndex: number;
  classes: ClassPickerClass[];
  controlsDisabled: boolean;
  courseId: string;
  courses: ClassPickerCourseOption[];
  initialError: string | null;
  inputRef: React.RefObject<HTMLInputElement | null>;
  isLoading: boolean;
  listOpen: boolean;
  loadError: string | null;
  onActiveIndexChange(index: number): void;
  onCancel(): void;
  onChangeCourse(value: string): void;
  onChangeProgram(value: string): void;
  onChangeQuery(value: string): void;
  onChangeSemester(value: string): void;
  onOpenChange(open: boolean): void;
  onRetry(): void;
  onSelect(item: ClassPickerClass): void;
  onSubmit(): void;
  programId: string;
  programs: ClassPickerProgramOption[];
  query: string;
  selectedClass: ClassPickerClass | null;
  semesterId: string;
  semesters: SemesterDto[];
  status: string;
};

export function ClassShortcutForm({
  activeIndex,
  classes,
  controlsDisabled,
  courseId,
  courses,
  initialError,
  inputRef,
  isLoading,
  listOpen,
  loadError,
  onActiveIndexChange,
  onCancel,
  onChangeCourse,
  onChangeProgram,
  onChangeQuery,
  onChangeSemester,
  onOpenChange,
  onRetry,
  onSelect,
  onSubmit,
  programId,
  programs,
  query,
  selectedClass,
  semesterId,
  semesters,
  status,
}: ClassShortcutFormProps): React.JSX.Element {
  return (
    <form
      className="space-y-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="grid gap-3.5 min-[761px]:grid-cols-3">
        <SemesterField
          disabled={Boolean(initialError)}
          onChange={onChangeSemester}
          semesters={semesters}
          value={semesterId}
        />
        <ProgramField
          disabled={controlsDisabled}
          onChange={onChangeProgram}
          programs={programs}
          value={programId}
        />
        <CourseField
          courses={courses}
          disabled={controlsDisabled}
          onChange={onChangeCourse}
          value={courseId}
        />
      </div>

      <div className={labelClassName}>
        <label htmlFor="class-shortcut-search">Kelas dan angkatan</label>
        <ClassShortcutCombobox
          activeIndex={activeIndex}
          disabled={controlsDisabled}
          inputRef={inputRef}
          isOpen={listOpen}
          items={classes}
          onActiveIndexChange={onActiveIndexChange}
          onChange={onChangeQuery}
          onOpenChange={onOpenChange}
          onSelect={onSelect}
          selectedId={selectedClass?.id ?? null}
          value={selectedClass?.name ?? query}
        />
      </div>

      <ShortcutFeedback
        initialError={initialError}
        loadError={loadError}
        onRetry={onRetry}
        status={status}
      />
      <ShortcutActions
        disabled={!selectedClass || isLoading || controlsDisabled}
        onCancel={onCancel}
      />
    </form>
  );
}
