import type { AssignedLecturer } from "@/modules/classes";
import type { FilledGradeFormDocumentModel } from "@/modules/operational-documents";
import {
  DHK_INSTITUTION_TITLE,
  DHK_SYSTEM_SUBTITLE,
  FILLED_GRADE_FORM_DOCUMENT_TITLE,
  formatCourseLabel,
  formatGradeScale,
  formatLecturersSummary,
  formatLetterGrade,
  formatNumericGrade,
  formatPjmkSummary,
  formatSemesterLabel,
  formatSignatureName,
  formatSignatureNip,
} from "@/modules/operational-documents/client";
import styles from "./filled-grade-form-preview.module.css";

const FILLED_GRADE_FORM_COLUMN_WIDTHS = ["5%", "18%", "25%", "14%", "15%", "23%"] as const;
const GRADE_SCALE_FOOTNOTE = formatGradeScale("≥");

function KopMetadata({ model }: { model: FilledGradeFormDocumentModel }): React.JSX.Element {
  const { context } = model;

  return (
    <dl className={styles.metadata}>
      <div>
        <dt>Semester:</dt> <dd>{formatSemesterLabel(context)}</dd>
      </div>
      <div>
        <dt>Nama Kelas &amp; Angkatan:</dt> <dd>{context.name}</dd>
      </div>
      <div>
        <dt>Program Studi:</dt> <dd>{context.program.name}</dd>
      </div>
      <div>
        <dt>Mata Kuliah:</dt> <dd>{formatCourseLabel(context)}</dd>
      </div>
      <div>
        <dt>Dosen PJMK:</dt> <dd>{formatPjmkSummary(context)}</dd>
      </div>
      <div>
        <dt>Dosen Pengampu:</dt> <dd>{formatLecturersSummary(context)}</dd>
      </div>
    </dl>
  );
}

function FilledGradeTable({ model }: { model: FilledGradeFormDocumentModel }): React.JSX.Element {
  return (
    <div className={styles.tableViewport}>
      <table aria-label="Formulir Nilai Terisi mahasiswa" className={styles.table}>
        <colgroup>
          {FILLED_GRADE_FORM_COLUMN_WIDTHS.map((width, index) => (
            <col key={index} style={{ width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col">No</th>
            <th scope="col">NIM</th>
            <th scope="col">Nama Mahasiswa</th>
            <th scope="col">Nilai Angka (0–100)</th>
            <th scope="col">Nilai Huruf (A/B+/B/C+/C/D/E)</th>
            <th scope="col">Status Kelulusan / Catatan</th>
          </tr>
        </thead>
        <tbody>
          {model.students.map((student, index) => (
            <tr key={student.studentId}>
              <td className={styles.centeredCell}>{index + 1}</td>
              <td className={styles.leftCell}>{student.nim}</td>
              <td className={styles.leftCell}>{student.name}</td>
              <td className={styles.centeredCell}>{formatNumericGrade(student.numericGrade)}</td>
              <td className={styles.centeredCell}>{formatLetterGrade(student.letterGrade)}</td>
              <td aria-label={`Status kelulusan / catatan ${student.name}`} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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

function SignatureSection({ model }: { model: FilledGradeFormDocumentModel }): React.JSX.Element {
  const pengampuSlots: Array<AssignedLecturer | null> =
    model.context.lecturers.length > 0 ? model.context.lecturers : [null];

  return (
    <section aria-label="Tanda tangan Dosen PJMK dan Pengampu" className={styles.signatureGrid}>
      {pengampuSlots.map((lecturer, index) => (
        <SignatureSlot
          key={lecturer ? lecturer.assignmentId : `empty-pengampu-${index}`}
          lecturer={lecturer}
          roleLabel="Dosen Pengampu,"
        />
      ))}
      <SignatureSlot lecturer={model.context.pjmk} roleLabel="Dosen PJMK," />
    </section>
  );
}

export function FilledGradeFormPreview({
  model,
}: {
  model: FilledGradeFormDocumentModel;
}): React.JSX.Element {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
      <article aria-label="Isi dokumen Formulir Nilai Terisi" className={styles.printRoot}>
        <div className={styles.paper}>
          <header className={styles.paperHeader}>
            <p>{DHK_INSTITUTION_TITLE}</p>
            <p>{DHK_SYSTEM_SUBTITLE}</p>
            <h3>{FILLED_GRADE_FORM_DOCUMENT_TITLE}</h3>
          </header>

          <KopMetadata model={model} />
          <FilledGradeTable model={model} />
          <p className={styles.gradeScale}>{GRADE_SCALE_FOOTNOTE}</p>
          <SignatureSection model={model} />
        </div>
      </article>
    </div>
  );
}
