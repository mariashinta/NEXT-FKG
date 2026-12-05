"use client";

import { useState } from "react";
import type { AssignedLecturer, ClassContext } from "@/modules/classes";
import type { LecturerDto } from "@/modules/master-data";
import { LecturerAssignmentDialog } from "./lecturer-assignment-dialog";
import { AssignmentSummary, ClassAssignmentHeader } from "./lecturer-assignment-layout";
import { LecturerPanel, PjmkPanel } from "./lecturer-assignment-panels";
import { getDepartments, sortLecturers } from "./lecturer-assignment-utils";

type LecturerAssignmentScreenProps = {
  classItem: ClassContext;
  eligibleLecturers: LecturerDto[];
  eligibleLecturersError?: string;
};

function sortAssignments(assignments: AssignedLecturer[]): AssignedLecturer[] {
  return [...assignments].sort(
    (left, right) =>
      left.lecturer.nip.localeCompare(right.lecturer.nip) ||
      left.assignmentId.localeCompare(right.assignmentId),
  );
}

function toAssignment(lecturer: LecturerDto, assignmentId: string): AssignedLecturer {
  return {
    assignmentId,
    lecturer: {
      id: lecturer.id,
      nip: lecturer.nip,
      name: lecturer.name,
      department: lecturer.department,
    },
  };
}

export function LecturerAssignmentScreen({
  classItem,
  eligibleLecturers,
  eligibleLecturersError,
}: LecturerAssignmentScreenProps): React.JSX.Element {
  const [pjmk, setPjmk] = useState(classItem.pjmk);
  const [selectedPjmkId, setSelectedPjmkId] = useState(classItem.pjmk?.lecturer.id ?? "");
  const [pjmkDepartment, setPjmkDepartment] = useState("");
  const [lecturers, setLecturers] = useState(() => sortAssignments(classItem.lecturers));
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const departments = getDepartments(eligibleLecturers);

  const visiblePjmk = sortLecturers(
    eligibleLecturers.filter(
      (lecturer) => !pjmkDepartment || lecturer.department === pjmkDepartment,
    ),
  );

  const assignedLecturerIds = new Set(lecturers.map(({ lecturer }) => lecturer.id));
  const availableForAssignment = eligibleLecturers.filter(({ id }) => !assignedLecturerIds.has(id));
  const selectedPjmk = eligibleLecturers.find(({ id }) => id === selectedPjmkId);

  function filterPjmkDepartment(department: string): void {
    setPjmkDepartment(department);
    const selectedLecturer = eligibleLecturers.find(({ id }) => id === selectedPjmkId);

    if (selectedLecturer && department && selectedLecturer.department !== department) {
      setSelectedPjmkId("");
    }
  }

  function saveAssignments(): void {
    if (!selectedPjmk) return;

    setPjmk(toAssignment(selectedPjmk, pjmk?.assignmentId ?? `draft-pjmk-${selectedPjmk.id}`));
    setAnnouncement("Dosen tampil sebagai PJMK pada rincian kelas.");
  }

  function addLecturers(selected: LecturerDto[]): void {
    setLecturers((current) =>
      sortAssignments([
        ...current,
        ...selected.map((lecturer) => toAssignment(lecturer, `draft-${lecturer.id}`)),
      ]),
    );
    setAnnouncement(
      "Semua dosen pengampu terpilih ditampilkan pada daftar penugasan kelas bersama Dosen PJMK.",
    );
    setIsDialogOpen(false);
  }

  function removeLecturer(assignmentId: string): void {
    setLecturers((current) =>
      current.filter((assignment) => assignment.assignmentId !== assignmentId),
    );
    setAnnouncement("Dosen pengampu dihapus dari penugasan kelas dan daftar langsung diperbarui.");
  }

  return (
    <main className="space-y-5">
      <ClassAssignmentHeader classItem={classItem} />

      <p className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm leading-6 text-sky-900">
        Batas 1 PJMK per kelas. Dosen pengampu bertindak sekaligus sebagai penguji pada ujian akhir
        semester.
      </p>

      {eligibleLecturersError ? (
        <p
          className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800"
          role="alert"
        >
          Daftar dosen aktif belum dapat dimuat. {eligibleLecturersError}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <PjmkPanel
          departments={departments}
          eligibleLecturers={eligibleLecturers}
          pjmk={pjmk}
          pjmkDepartment={pjmkDepartment}
          selectedPjmkId={selectedPjmkId}
          setPjmkDepartment={filterPjmkDepartment}
          setSelectedPjmkId={setSelectedPjmkId}
          visiblePjmk={visiblePjmk}
        />
        <LecturerPanel
          disabled={Boolean(eligibleLecturersError)}
          lecturers={lecturers}
          onAdd={() => setIsDialogOpen(true)}
          onRemove={removeLecturer}
        />
      </div>

      <AssignmentSummary
        canSave={Boolean(selectedPjmk)}
        lecturerCount={lecturers.length}
        onSave={saveAssignments}
        pjmkCount={selectedPjmkId || pjmk ? 1 : 0}
      />

      <p aria-live="polite" className="sr-only" role="status">
        {announcement}
      </p>

      {isDialogOpen ? (
        <LecturerAssignmentDialog
          departments={departments}
          lecturers={availableForAssignment}
          onAdd={addLecturers}
          onClose={() => setIsDialogOpen(false)}
        />
      ) : null}
    </main>
  );
}
