import Link from "next/link";
import type { ArchiveStatus } from "@/modules/archive/client";
import { formatArchiveStatusLabel } from "@/modules/archive/client";
import type { ClassContext } from "@/modules/classes";
import { ClassDetailHero } from "./class-detail-hero";
import type { ClassInfoEditConfig } from "./class-info-edit-button";
import { ClassInfoEditButton } from "./class-info-edit-button";
import { ClassDetailTabs } from "./class-detail-tabs";
import {
  ClassPageHeader,
  ClassStatusBadge,
  classCard,
  classSecondaryButton,
  classSmallButton,
} from "./class-patterns";

export type ClassDetailArchiveStatus = {
  dhk: ArchiveStatus;
  dhun: ArchiveStatus;
};

export type ClassDetailScreenProps = {
  archiveStatus?: ClassDetailArchiveStatus;
  archiveStatusError?: string | null;
  classItem: ClassContext;
  edit?: ClassInfoEditConfig | null;
  editOptionsError?: string | null;
};

type ClassDetailFieldProps = {
  label: string;
  value: string;
};

function ClassDetailField({ label, value }: ClassDetailFieldProps): React.JSX.Element {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] text-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-[11px] font-bold text-ink">{value}</dd>
    </div>
  );
}

function quickActions(classId: string): { href: string; label: string }[] {
  return [
    { href: `/kelas/${classId}/dhk`, label: "Daftar Hadir Kuliah" },
    { href: `/kelas/${classId}/dhu`, label: "Daftar Hadir Ujian dan Nilai" },
    { href: `/kelas/${classId}/nilai`, label: "Input Nilai" },
    { href: `/kelas/${classId}/arsip`, label: "Riwayat Arsip Kelas" },
  ];
}

type LecturerAssignmentCardProps = {
  classItem: ClassContext;
};

function LecturerAssignmentCard({ classItem }: LecturerAssignmentCardProps): React.JSX.Element {
  return (
    <section aria-labelledby="class-lecturer-title" className={`${classCard} p-[18px]`}>
      <header className="mb-[15px] flex items-start justify-between gap-3">
        <h2
          className="font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
          id="class-lecturer-title"
        >
          Penugasan dosen
        </h2>
        <Link className={classSmallButton} href={`/kelas/${classItem.id}/dosen`}>
          Kelola
        </Link>
      </header>
      {classItem.pjmk ? (
        <>
          <p className="break-words text-[11px] font-bold text-ink">
            {classItem.pjmk.lecturer.name}
          </p>
          <p className="mt-0.5 text-[10px] text-muted">PJMK</p>
        </>
      ) : (
        <p className="text-[11px] text-muted">PJMK belum ditetapkan.</p>
      )}
      <div className="mt-3">
        <p className="text-[10px] text-muted">Dosen Pengampu:</p>
        {classItem.lecturers.length > 0 ? (
          <ul className="mt-1 grid gap-1 text-[12px]">
            {classItem.lecturers.map((assignment) => (
              <li className="break-words" key={assignment.assignmentId}>
                <b className="text-[11px] text-ink">{assignment.lecturer.name}</b>{" "}
                <small className="text-[10px] text-muted">({assignment.lecturer.department})</small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[11px] text-muted">Belum ada dosen pengampu.</p>
        )}
      </div>
    </section>
  );
}

type ArchiveStatusCardProps = {
  archiveStatus: ClassDetailArchiveStatus;
  classId: string;
  error?: string | null;
};

function ArchiveStatusCard({
  archiveStatus,
  classId,
  error = null,
}: ArchiveStatusCardProps): React.JSX.Element {
  return (
    <section aria-labelledby="class-archive-status-title" className={`${classCard} p-[18px]`}>
      <header className="mb-[15px] flex items-start justify-between gap-3">
        <h2
          className="font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
          id="class-archive-status-title"
        >
          Status arsip
        </h2>
        <Link className={classSmallButton} href={`/kelas/${classId}/arsip`}>
          Kelola
        </Link>
      </header>
      {error ? (
        <p className="text-[11px] text-danger" role="alert">
          {error}
        </p>
      ) : (
        <div className="grid gap-1.5">
          <div className="flex items-center justify-between gap-3 text-[10px] text-muted">
            <span>DHK</span>
            <ClassStatusBadge tone={archiveStatus.dhk}>
              {formatArchiveStatusLabel(archiveStatus.dhk)}
            </ClassStatusBadge>
          </div>
          <div className="flex items-center justify-between gap-3 text-[10px] text-muted">
            <span>DHUN</span>
            <ClassStatusBadge tone={archiveStatus.dhun}>
              {formatArchiveStatusLabel(archiveStatus.dhun)}
            </ClassStatusBadge>
          </div>
        </div>
      )}
    </section>
  );
}

export function ClassDetailScreen({
  archiveStatus = { dhk: "menunggu", dhun: "menunggu" },
  archiveStatusError = null,
  classItem,
  edit = null,
  editOptionsError = null,
}: ClassDetailScreenProps): React.JSX.Element {
  const semester = `${classItem.semester.term} ${classItem.semester.startYear}/${classItem.semester.endYear}`;
  const program = classItem.program.code + " — " + classItem.program.name;
  const course = classItem.course.code + " — " + classItem.course.name;

  return (
    <main className="space-y-[13px]">
      <ClassPageHeader
        action={
          <Link className={classSecondaryButton} href="/kelas">
            ← Daftar kelas
          </Link>
        }
        description={`${classItem.name} · ${semester}`}
        eyebrow="Akademik / kelas / rincian"
        title="Rincian Kelas"
      />

      <ClassDetailHero
        action={edit ? <ClassInfoEditButton classItem={classItem} config={edit} /> : undefined}
        classItem={classItem}
      />

      {editOptionsError ? (
        <p
          className="rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[11px] leading-5 text-danger"
          role="alert"
        >
          {editOptionsError}
        </p>
      ) : null}

      <ClassDetailTabs activeTab="information" classId={classItem.id} />

      <div className="grid gap-[14px] min-[1081px]:grid-cols-[minmax(0,1.5fr)_minmax(250px,0.7fr)]">
        <div className="grid gap-[14px]">
          <section aria-labelledby="class-academic-info-title" className={`${classCard} p-[18px]`}>
            <header className="mb-[15px]">
              <h2
                className="font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
                id="class-academic-info-title"
              >
                Informasi akademik
              </h2>
              <p className="mt-1 text-[10px] text-muted">Atribut kelas terakhir tersimpan</p>
            </header>
            <dl className="grid gap-[13px] nav:grid-cols-2">
              <ClassDetailField label="Semester" value={semester} />
              <ClassDetailField
                label="Peserta"
                value={`${classItem.activeStudentCount} mahasiswa aktif`}
              />
              <ClassDetailField label="Program studi" value={program} />
              <ClassDetailField label="Tahun angkatan" value={`Angkatan ${classItem.cohortYear}`} />
              <ClassDetailField label="Mata kuliah" value={course} />
            </dl>
          </section>

          <section aria-labelledby="class-quick-actions-title" className={`${classCard} p-[18px]`}>
            <header className="mb-[15px]">
              <h2
                className="font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
                id="class-quick-actions-title"
              >
                Akses Cepat Kelas
              </h2>
            </header>
            <div className="flex flex-wrap gap-[7px]">
              {quickActions(classItem.id).map((action) => (
                <Link className={classSmallButton} href={action.href} key={action.href}>
                  {action.label}
                </Link>
              ))}
            </div>
          </section>
        </div>

        <aside className="grid gap-[14px]">
          <LecturerAssignmentCard classItem={classItem} />
          <ArchiveStatusCard
            archiveStatus={archiveStatus}
            classId={classItem.id}
            error={archiveStatusError}
          />
        </aside>
      </div>
    </main>
  );
}
