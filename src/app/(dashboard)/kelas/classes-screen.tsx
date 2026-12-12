"use client";

import { useState } from "react";
import type { ClassChanges, ClassContext, ClassInput, ClassRecord, UUID } from "@/modules/classes";
import type { ClassCreationOptions, SemesterDto } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { ClassForm } from "./class-form";
import { ClassList, ClassesHeader } from "./classes-list";
import type { ClassListFilters } from "./class-list-filters";
import { ClassNotice } from "./class-patterns";

type ClassesPaginationInfo = {
  page: number;
  limit: number;
  total: number;
};

export type ClassesScreenProps = {
  actions: {
    create: (input: ClassInput) => Promise<Result<ClassRecord>>;
    update: (classId: UUID, changes: ClassChanges) => Promise<Result<ClassRecord>>;
    loadOptions: (programId: UUID) => Promise<Result<ClassCreationOptions>>;
  };
  initialClasses: ClassContext[];
  options: ClassCreationOptions;
  pagination?: ClassesPaginationInfo | null;
  optionsError?: string | null;
  loadError?: string | null;
  filters?: ClassListFilters;
  filterSemesters?: SemesterDto[];
  filterOptionsError?: string | null;
};

type ClassFormDialogProps = {
  isOpen: boolean;
  classItem?: ClassContext;
  loadOptions: ClassesScreenProps["actions"]["loadOptions"];
  onCancel: () => void;
  onSave: ClassesScreenProps["actions"]["create"];
  options: ClassCreationOptions;
};

function OptionsLoadError({ message }: { message: string | null }): React.JSX.Element | null {
  if (!message) return null;

  return (
    <p
      className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
      role="alert"
    >
      {message}
    </p>
  );
}

function ClassFormDialog({
  isOpen,
  classItem,
  loadOptions,
  onCancel,
  onSave,
  options,
}: ClassFormDialogProps): React.JSX.Element | null {
  if (!isOpen) return null;

  return (
    <ClassForm
      classItem={classItem}
      key={classItem?.id ?? "new-class"}
      loadOptions={loadOptions}
      onCancel={onCancel}
      onSave={onSave}
      options={options}
    />
  );
}

function createSaveHandler(
  actions: ClassesScreenProps["actions"],
  editingClass: ClassContext | null,
  onSaved: () => void,
): (input: ClassInput) => Promise<Result<ClassRecord>> {
  return async (input) => {
    const result = editingClass
      ? await actions.update(editingClass.id, {
          programId: input.programId,
          courseId: input.courseId,
          cohortYear: input.cohortYear,
        })
      : await actions.create(input);

    if (result.ok) onSaved();

    return result;
  };
}

function ActiveSemesterNotice({
  semesters,
}: {
  semesters: SemesterDto[];
}): React.JSX.Element | null {
  const activeSemester = semesters.filter((semester) => semester.active).at(0);

  if (!activeSemester) return null;

  return (
    <ClassNotice>
      <b>
        {activeSemester.term} {activeSemester.startYear}/{activeSemester.endYear}
      </b>{" "}
      · kelas baru terhubung ke semester yang dipilih.
    </ClassNotice>
  );
}

export function ClassesScreen({
  actions,
  initialClasses,
  options,
  pagination = null,
  optionsError = null,
  loadError = null,
  filters = {},
  filterSemesters,
  filterOptionsError = null,
}: ClassesScreenProps): React.JSX.Element {
  const [isCreating, setIsCreating] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassContext | null>(null);

  function cancelForm(): void {
    setIsCreating(false);
    setEditingClass(null);
  }

  const saveClass = createSaveHandler(actions, editingClass, cancelForm);
  const filterSemesterOptions = filterSemesters ?? options.semesters;

  return (
    <main className="space-y-[13px]">
      <ClassesHeader disabled={Boolean(optionsError)} onCreate={() => setIsCreating(true)} />
      <OptionsLoadError message={optionsError} />
      <OptionsLoadError message={filterOptionsError} />
      <ActiveSemesterNotice semesters={filterSemesterOptions} />
      <ClassList
        classes={initialClasses}
        filterPrograms={options.programs}
        filterSemesters={filterSemesterOptions}
        filters={filters}
        loadError={loadError}
        onEdit={setEditingClass}
        pagination={pagination}
      />
      <ClassFormDialog
        classItem={editingClass ?? undefined}
        isOpen={isCreating || Boolean(editingClass)}
        loadOptions={actions.loadOptions}
        onCancel={cancelForm}
        onSave={saveClass}
        options={options}
      />
    </main>
  );
}
