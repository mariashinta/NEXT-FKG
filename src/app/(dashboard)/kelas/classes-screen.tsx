"use client";

import { useState } from "react";
import type { ClassChanges, ClassContext, ClassInput, ClassRecord, UUID } from "@/modules/classes";
import type { ClassCreationOptions } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { ClassForm } from "./class-form";
import { ClassList, ClassesHeader } from "./classes-list";

export type ClassesScreenProps = {
  actions: {
    create: (input: ClassInput) => Promise<Result<ClassRecord>>;
    update: (classId: UUID, changes: ClassChanges) => Promise<Result<ClassRecord>>;
    loadOptions: (programId: UUID) => Promise<Result<ClassCreationOptions>>;
  };
  initialClasses: ClassContext[];
  options: ClassCreationOptions;
  optionsError?: string | null;
  isLoading?: boolean;
  loadError?: string | null;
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

export function ClassesScreen({
  actions,
  initialClasses,
  options,
  optionsError = null,
  isLoading = false,
  loadError = null,
}: ClassesScreenProps): React.JSX.Element {
  const [isCreating, setIsCreating] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassContext | null>(null);

  function cancelForm(): void {
    setIsCreating(false);
    setEditingClass(null);
  }

  const saveClass = createSaveHandler(actions, editingClass, cancelForm);

  if (isLoading) {
    return (
      <p
        className="rounded-xl border border-slate-200 bg-white px-5 py-8 text-sm text-slate-600"
        role="status"
      >
        Memuat daftar kelas…
      </p>
    );
  }

  return (
    <main className="space-y-6">
      <ClassesHeader disabled={Boolean(optionsError)} onCreate={() => setIsCreating(true)} />
      <OptionsLoadError message={optionsError} />
      <ClassList classes={initialClasses} loadError={loadError} onEdit={setEditingClass} />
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
