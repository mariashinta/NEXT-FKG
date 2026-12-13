"use client";

import { useState } from "react";
import type { AssignedLecturer, ClassContext, UUID } from "@/modules/classes";
import type { LecturerDto } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import type { ClassInfoEditConfig } from "../../class-info-edit-button";
import { AttendanceSection } from "./attendance-section";
import type {
  AttendanceScreenData,
  AttendanceTotalsHandler,
  AttendanceUploadHandler,
} from "./attendance-types";
import { LecturerAssignmentDialog } from "./lecturer-assignment-dialog";
import {
  AssignmentAlerts,
  AssignmentPageChrome,
  AssignmentSummary,
} from "./lecturer-assignment-layout";
import { LecturerPanel, PjmkPanel } from "./lecturer-assignment-panels";
import { getDepartments, sortLecturers } from "./lecturer-assignment-utils";

type LecturerAssignmentScreenProps = {
  classItem: ClassContext;
  edit?: ClassInfoEditConfig | null;
  eligibleLecturers: LecturerDto[];
  eligibleLecturersError?: string;
  attendance: AttendanceScreenData;
  onSaveTotals: AttendanceTotalsHandler;
  onUploadScan?: AttendanceUploadHandler;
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
  actions,
  classItem,
  edit = null,
  eligibleLecturers,
  eligibleLecturersError,
  attendance,
  onSaveTotals,
  onUploadScan,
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
    <main className="space-y-[13px]">
      <AssignmentPageChrome classItem={classItem} edit={edit} />

      <AssignmentAlerts
        actionError={actionError}
        isDialogOpen={isDialogOpen}
        lecturersError={eligibleLecturersError}
      />

      <div className="grid gap-[14px] nav:grid-cols-2">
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

      <AttendanceSection
        classId={classItem.id}
        data={attendance}
        onSaveTotals={onSaveTotals}
        onUploadScan={onUploadScan}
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
