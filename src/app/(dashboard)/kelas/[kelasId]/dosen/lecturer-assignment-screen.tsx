"use client";

import { useState } from "react";
import type { AssignedLecturer, ClassContext, UUID } from "@/modules/classes";
import type { LecturerDto } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { LecturerAssignmentDialog } from "./lecturer-assignment-dialog";
import { AssignmentSummary, ClassAssignmentHeader } from "./lecturer-assignment-layout";
import { LecturerPanel, PjmkPanel } from "./lecturer-assignment-panels";
import { getDepartments, sortLecturers } from "./lecturer-assignment-utils";

type LecturerAssignmentScreenProps = {
  classItem: ClassContext;
  eligibleLecturers: LecturerDto[];
  eligibleLecturersError?: string;
  actions: {
    setPjmk: (classId: UUID, lecturerId: UUID) => Promise<Result<ClassContext>>;
    addLecturers: (classId: UUID, lecturerIds: UUID[]) => Promise<Result<ClassContext>>;
    removeAssignment: (classId: UUID, assignmentId: UUID) => Promise<Result<ClassContext>>;
  };
};

function sortAssignments(assignments: AssignedLecturer[]): AssignedLecturer[] {
  return [...assignments].sort(
    (left, right) =>
      left.lecturer.nip.localeCompare(right.lecturer.nip) ||
      left.assignmentId.localeCompare(right.assignmentId),
  );
}

export function LecturerAssignmentScreen({
  classItem,
  eligibleLecturers,
  eligibleLecturersError,
  actions,
}: LecturerAssignmentScreenProps): React.JSX.Element {
  const [pjmk, setPjmk] = useState(classItem.pjmk);
  const [selectedPjmkId, setSelectedPjmkId] = useState(classItem.pjmk?.lecturer.id ?? "");
  const [pjmkDepartment, setPjmkDepartment] = useState("");
  const [lecturers, setLecturers] = useState(() => sortAssignments(classItem.lecturers));
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingMutation, setPendingMutation] = useState<"pjmk" | "add" | "remove" | null>(null);
  const isMutating = pendingMutation !== null;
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
    setActionError("");
    setPjmkDepartment(department);
    const selectedLecturer = eligibleLecturers.find(({ id }) => id === selectedPjmkId);

    if (selectedLecturer && department && selectedLecturer.department !== department) {
      setSelectedPjmkId("");
    }
  }

  async function saveAssignments(): Promise<void> {
    if (!selectedPjmk || isMutating) return;

    setActionError("");
    setPendingMutation("pjmk");

    try {
      const result = await actions.setPjmk(classItem.id, selectedPjmk.id);

      if (!result.ok) {
        setActionError(result.error.message);

        return;
      }

      setPjmk(result.data.pjmk);
      setLecturers(sortAssignments(result.data.lecturers));
      setSelectedPjmkId(result.data.pjmk?.lecturer.id ?? "");
      setAnnouncement("Dosen tampil sebagai PJMK pada rincian kelas.");
    } catch {
      setActionError("Penugasan dosen belum dapat diproses. Coba lagi.");
    } finally {
      setPendingMutation(null);
    }
  }

  function applyAssignmentContext(context: ClassContext): void {
    setPjmk(context.pjmk);
    setLecturers(sortAssignments(context.lecturers));
  }

  async function addLecturers(selected: LecturerDto[]): Promise<void> {
    if (selected.length === 0 || isMutating) return;

    setActionError("");
    setPendingMutation("add");

    try {
      const result = await actions.addLecturers(
        classItem.id,
        selected.map(({ id }) => id),
      );

      if (!result.ok) {
        setActionError(result.error.message);

        return;
      }

      applyAssignmentContext(result.data);
      setAnnouncement(
        "Semua dosen pengampu terpilih ditampilkan pada daftar penugasan kelas bersama Dosen PJMK.",
      );
      setIsDialogOpen(false);
    } catch {
      setActionError("Penugasan dosen belum dapat diproses. Coba lagi.");
    } finally {
      setPendingMutation(null);
    }
  }

  async function removeLecturer(assignmentId: string): Promise<void> {
    if (isMutating) return;

    setActionError("");
    setPendingMutation("remove");

    try {
      const result = await actions.removeAssignment(classItem.id, assignmentId);

      if (!result.ok) {
        setActionError(result.error.message);

        return;
      }

      applyAssignmentContext(result.data);
      setAnnouncement(
        "Dosen pengampu dihapus dari penugasan kelas dan daftar langsung diperbarui.",
      );
    } catch {
      setActionError("Penugasan dosen belum dapat diproses. Coba lagi.");
    } finally {
      setPendingMutation(null);
    }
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

      {actionError && !isDialogOpen ? (
        <p
          className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800"
          role="alert"
        >
          {actionError}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <PjmkPanel
          departments={departments}
          disabled={pendingMutation === "pjmk"}
          eligibleLecturers={eligibleLecturers}
          pjmk={pjmk}
          pjmkDepartment={pjmkDepartment}
          selectedPjmkId={selectedPjmkId}
          setPjmkDepartment={filterPjmkDepartment}
          setSelectedPjmkId={(lecturerId) => {
            setActionError("");
            setSelectedPjmkId(lecturerId);
          }}
          visiblePjmk={visiblePjmk}
        />
        <LecturerPanel
          addDisabled={Boolean(eligibleLecturersError) || isMutating}
          lecturers={lecturers}
          onAdd={() => {
            setActionError("");
            setIsDialogOpen(true);
          }}
          onRemove={(assignmentId) => void removeLecturer(assignmentId)}
          removeDisabled={isMutating}
        />
      </div>

      <AssignmentSummary
        canSave={Boolean(selectedPjmk)}
        disabled={isMutating}
        isSaving={pendingMutation === "pjmk"}
        lecturerCount={lecturers.length}
        onSave={() => void saveAssignments()}
        pjmkCount={selectedPjmkId || pjmk ? 1 : 0}
      />

      <p aria-live="polite" className="sr-only" role="status">
        {announcement}
      </p>

      {isDialogOpen ? (
        <LecturerAssignmentDialog
          departments={departments}
          lecturers={availableForAssignment}
          error={actionError}
          isPending={pendingMutation === "add"}
          onAdd={(selected) => void addLecturers(selected)}
          onClose={() => {
            if (isMutating) return;
            setIsDialogOpen(false);
            setActionError("");
          }}
        />
      ) : null}
    </main>
  );
}
