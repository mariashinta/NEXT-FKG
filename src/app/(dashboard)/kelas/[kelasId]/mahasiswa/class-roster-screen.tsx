"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useState } from "react";
import type { ActiveRoster, ClassContext, RosterMember } from "@/modules/classes";
import type { ProgramDto } from "@/modules/master-data";
import type { ClassInfoEditConfig } from "../../class-info-edit-button";
import { ClassInfoEditButton } from "../../class-info-edit-button";
import { ClassDetailHero } from "../../class-detail-hero";
import { ClassDetailTabs } from "../../class-detail-tabs";
import { ClassPageHeader, classPrimaryButton, classSecondaryButton } from "../../class-patterns";
import { ClassRosterPanel } from "./class-roster-content";
import { StudentEnrollmentDialog } from "./student-enrollment-dialog";
import { StudentRemovalDialog } from "./student-removal-dialog";
import type { ClassRosterActions } from "./student-roster-types";

export type ClassRosterScreenProps = {
  actions: ClassRosterActions;
  classItem: ClassContext;
  edit?: ClassInfoEditConfig | null;
  initialRoster: ActiveRoster;
  programs: ProgramDto[];
};

function readCapacity(programs: ProgramDto[], programId: string): number | null {
  const capacity = programs.find(({ id }) => id === programId)?.defaultCapacity;

  return capacity && capacity > 0 ? capacity : null;
}

function matchesQuery(student: RosterMember, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase("id");

  if (needle === "") return true;

  return (
    student.name.toLocaleLowerCase("id").includes(needle) ||
    student.nim.toLocaleLowerCase("id").includes(needle)
  );
}

export function ClassRosterScreen({
  actions,
  classItem,
  edit = null,
  initialRoster,
  programs,
}: ClassRosterScreenProps): React.JSX.Element {
  const [roster, setRoster] = useState(initialRoster);
  const [query, setQuery] = useState("");
  const [isEnrollmentOpen, setIsEnrollmentOpen] = useState(false);
  const [studentToRemove, setStudentToRemove] = useState<RosterMember | null>(null);
  const capacity = readCapacity(programs, classItem.programId);
  const visibleStudents = roster.students.filter((student) => matchesQuery(student, query));

  function acceptRoster(nextRoster: ActiveRoster): void {
    setRoster(nextRoster);
    setIsEnrollmentOpen(false);
    setStudentToRemove(null);
  }

  return (
    <main className="space-y-[13px]">
      <ClassPageHeader
        action={
          <>
            <Link className={classSecondaryButton} href={`/kelas/${classItem.id}`}>
              ← Rincian kelas
            </Link>
            <button
              className={classPrimaryButton}
              onClick={() => setIsEnrollmentOpen(true)}
              type="button"
            >
              <Plus aria-hidden="true" size={15} />
              Tambah peserta
            </button>
          </>
        }
        description="Daftar tersimpan digunakan pada rincian dan dokumen ekspor."
        eyebrow={`Kelas / ${classItem.name}`}
        title="Mahasiswa Peserta"
      />

      <ClassDetailHero
        action={edit ? <ClassInfoEditButton classItem={classItem} config={edit} /> : undefined}
        classItem={classItem}
      />

      <ClassDetailTabs activeTab="students" classId={classItem.id} />

      <ClassRosterPanel
        capacity={capacity}
        classItem={classItem}
        onQueryChange={setQuery}
        onReload={() => window.location.reload()}
        onRemove={setStudentToRemove}
        query={query}
        students={visibleStudents}
        totalCount={roster.students.length}
      />

      {isEnrollmentOpen ? (
        <StudentEnrollmentDialog
          actions={actions}
          cohortYear={classItem.cohortYear}
          currentProgramId={classItem.programId}
          enrolledIds={new Set(roster.students.map((student) => student.studentId))}
          onAdded={acceptRoster}
          onClose={() => setIsEnrollmentOpen(false)}
          onStaleRoster={() => window.location.reload()}
          programs={programs}
        />
      ) : null}

      {studentToRemove ? (
        <StudentRemovalDialog
          onClose={() => setStudentToRemove(null)}
          onRemove={actions.removeStudent}
          onRemoved={acceptRoster}
          student={studentToRemove}
        />
      ) : null}
    </main>
  );
}
