"use client";

import { useState } from "react";
import type { ClassContext, ClassInput } from "@/modules/classes";
import { makeClassName } from "@/modules/classes/class-name";
import type { ClassCreationOptions } from "@/modules/master-data";
import { useClassFixtures } from "./class-fixture-provider";
import { ClassForm } from "./class-form";
import { ClassList, ClassesHeader } from "./classes-list";

export type ClassesScreenProps = {
  options: ClassCreationOptions;
  isLoading?: boolean;
  loadError?: string | null;
};

function createClassContext(input: ClassInput, options: ClassCreationOptions): ClassContext | null {
  const semester = options.semesters.find((candidate) => candidate.id === input.semesterId);
  const program = options.programs.find((candidate) => candidate.id === input.programId);
  const course = options.courses.find((candidate) => candidate.id === input.courseId);

  if (!semester || !program || !course || course.programId !== program.id) return null;

  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    semesterId: semester.id,
    programId: program.id,
    courseId: course.id,
    cohortYear: input.cohortYear,
    name: makeClassName(program, input.cohortYear),
    rosterVersion: 0,
    createdAt: now,
    updatedAt: now,
    semester: {
      id: semester.id,
      startYear: semester.startYear,
      endYear: semester.endYear,
      term: semester.term,
      active: semester.active,
    },
    program: { id: program.id, code: program.code, name: program.name, level: program.level },
    course: { id: course.id, code: course.code, name: course.name },
    pjmk: null,
    lecturers: [],
    activeStudentCount: 0,
  };
}

function updateClassContext(
  current: ClassContext,
  input: ClassInput,
  options: ClassCreationOptions,
): ClassContext | null {
  const program = options.programs.find((candidate) => candidate.id === input.programId);
  const course = options.courses.find((candidate) => candidate.id === input.courseId);

  if (!program || !course || course.programId !== program.id) return null;

  return {
    ...current,
    programId: program.id,
    courseId: course.id,
    cohortYear: input.cohortYear,
    name: makeClassName(program, input.cohortYear),
    updatedAt: new Date().toISOString(),
    program: { id: program.id, code: program.code, name: program.name, level: program.level },
    course: { id: course.id, code: course.code, name: course.name },
  };
}

export function ClassesScreen({
  options,
  isLoading = false,
  loadError = null,
}: ClassesScreenProps): React.JSX.Element {
  const { classes, setClasses } = useClassFixtures();
  const [isCreating, setIsCreating] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassContext | null>(null);

  function saveClass(input: ClassInput): void {
    if (editingClass) {
      const updated = updateClassContext(editingClass, input, options);

      if (!updated) return;

      setClasses((current) =>
        current
          .map((classItem) => (classItem.id === updated.id ? updated : classItem))
          .sort((left, right) => left.name.localeCompare(right.name)),
      );
      setEditingClass(null);

      return;
    }

    const created = createClassContext(input, options);

    if (!created) return;

    setClasses((current) =>
      [...current, created].sort((left, right) => left.name.localeCompare(right.name)),
    );
    setIsCreating(false);
  }

  function cancelForm(): void {
    setIsCreating(false);
    setEditingClass(null);
  }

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
      <ClassesHeader onCreate={() => setIsCreating(true)} />
      <ClassList classes={classes} loadError={loadError} onEdit={setEditingClass} />

      {isCreating || editingClass ? (
        <ClassForm
          classItem={editingClass ?? undefined}
          key={editingClass?.id ?? "new-class"}
          onCancel={cancelForm}
          onSave={saveClass}
          options={options}
        />
      ) : null}
    </main>
  );
}
