import type { AssignedLecturer } from "@/modules/classes";
import type { DhunDocumentModel } from "@/modules/operational-documents";
import {
  DHK_INSTITUTION_TITLE,
  formatCourseLabel,
  formatExamTypeLabel,
  formatLecturersSummary,
  formatLetterGrade,
  formatNumericGrade,
  formatPjmkSummary,
  formatSemesterLabel,
  formatSignatureName,
  formatSignatureNip,
} from "@/modules/operational-documents/client";
import styles from "./dhun-preview.module.css";

function KopMetadata({ model }: { model: DhunDocumentModel }): React.JSX.Element {
  const { context } = model;

  return (
    <dl className={styles.metadata}>
      <div>
        <dt>Mata Kuliah:</dt> <dd>{formatCourseLabel(context)}</dd>
      </div>
      <div>
        <dt>Kelas:</dt> <dd>{context.name}</dd>
      </div>
      <div>
        <dt>Program Studi:</dt> <dd>{context.program.name}</dd>
      </div>
      <div>
        <dt>Semester:</dt> <dd>{formatSemesterLabel(context)}</dd>
      </div>
      <div>
        <dt>Dosen PJMK:</dt> <dd>{formatPjmkSummary(context)}</dd>
      </div>
      <div className={styles.metadataFull}>
        <dt>Dosen Pengampu / Penguji:</dt> <dd>{formatLecturersSummary(context)}</dd>
      </div>
    </dl>
  );
}

const DHUN_COLUMN_WIDTHS = ["5%", "18%", "25%", "17%", "10%", "9%", "16%"] as const;

function AttendanceAndGradeTable({ model }: { model: DhunDocumentModel }): React.JSX.Element {
  return (
    <div className={styles.tableViewport}>
      <table aria-label="Daftar Hadir Ujian dan Nilai mahasiswa" className={styles.table}>
        <colgroup>
          {DHUN_COLUMN_WIDTHS.map((width, index) => (
            <col key={index} style={{ width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col">No</th>
            <th scope="col">NIM</th>
            <th scope="col">Nama Mahasiswa</th>
            <th scope="col">Tanda Tangan Mahasiswa (Ujian)</th>
            <th scope="col">Nilai Angka</th>
            <th scope="col">Nilai Huruf</th>
            <th scope="col">Catatan / Keterangan</th>
          </tr>
        </thead>
        <tbody>
          {model.students.map((student, index) => (
            <tr key={student.studentId}>
              <td className={styles.centeredCell}>{index + 1}</td>
              <td className={styles.leftCell}>{student.nim}</td>
              <td className={styles.leftCell}>{student.name}</td>
              <td aria-label={`Tanda tangan ujian ${student.name}`} />
              <td className={styles.centeredCell}>{formatNumericGrade(student.numericGrade)}</td>
              <td className={styles.centeredCell}>{formatLetterGrade(student.letterGrade)}</td>
              <td aria-label={`Catatan ${student.name}`} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ExamMinutesSection({ participantCount }: { participantCount: number }): React.JSX.Element {
  return (
    <section aria-label="Berita Acara Ujian" className={styles.minutesBox}>
      <h4 className={styles.minutesTitle}>Berita Acara Ujian</h4>
      <dl className={styles.minutesRows}>
        <div className={styles.minutesPairRow}>
          <div>
            <dt>Tanggal Ujian:</dt> <dd>................................</dd>
          </div>
          <div>
            <dt>Ruang Ujian:</dt> <dd>..................................</dd>
          </div>
        </div>
        <div className={styles.minutesCountRow}>
          <div>
            <dt>Jumlah Peserta Terdaftar:</dt> <dd>{participantCount}</dd>
          </div>
          <div>
            <dt>Jumlah Hadir:</dt> <dd>..............</dd>
          </div>
          <div>
            <dt>Jumlah Tidak Hadir:</dt> <dd>..............</dd>
          </div>
        </div>
      </dl>
    </section>
  );
}

function SignatureSlot({
  roleLabel,
  lecturer,
}: {
  roleLabel: string;
  lecturer: AssignedLecturer | null;
}): React.JSX.Element {
  return (
    <div className={styles.signatureSlot}>
      <p>{roleLabel}</p>
      <div aria-hidden="true" className={styles.signatureGap} />
      <p className={styles.signatureName}>{formatSignatureName(lecturer)}</p>
      <p>{formatSignatureNip(lecturer)}</p>
    </div>
  );
}

function SignatureSection({ model }: { model: DhunDocumentModel }): React.JSX.Element {
  const pengampuSlots: Array<AssignedLecturer | null> =
    model.context.lecturers.length > 0 ? model.context.lecturers : [null];

  return (
    <section aria-label="Tanda tangan Dosen PJMK dan Pengampu" className={styles.signatureGrid}>
      {pengampuSlots.map((lecturer, index) => (
        <SignatureSlot
          key={lecturer ? lecturer.assignmentId : `empty-pengampu-${index}`}
          lecturer={lecturer}
          roleLabel="Dosen Pengampu / Penguji,"
        />
      ))}
      <SignatureSlot lecturer={model.context.pjmk} roleLabel="Dosen PJMK," />
    </section>
  );
}

export function DhunPreview({ model }: { model: DhunDocumentModel }): React.JSX.Element {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
      <article
        aria-label="Isi dokumen DHUN"
        className={styles.printRoot}
        data-exam-type={model.examType}
      >
        <div className={styles.paper}>
          <header className={styles.paperHeader}>
            <strong>{DHK_INSTITUTION_TITLE}</strong>
            <strong>DAFTAR HADIR UJIAN DAN NILAI (DHUN)</strong>
            <span>
              Program Pascasarjana dan Spesialis · Semester {formatSemesterLabel(model.context)}
            </span>
            <span>{formatExamTypeLabel(model.examType)}</span>
          </header>

          <KopMetadata model={model} />
          <AttendanceAndGradeTable model={model} />
          <ExamMinutesSection participantCount={model.students.length} />
          <SignatureSection model={model} />
        </div>
      </article>
    </div>
  );
}
