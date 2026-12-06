import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { AssignedLecturer } from "@/modules/classes";
import {
  FILLED_GRADE_FORM_DOCUMENT_TITLE,
  formatCourseLabel,
  formatLecturersSummary,
  formatLetterGrade,
  formatNumericGrade,
  formatPjmkSummary,
  formatSemesterLabel,
  formatSignatureName,
  formatSignatureNip,
} from "./document-metadata";
import {
  DocumentKopShell,
  DocumentPageFooter,
  DocumentRunningHeader,
  documentPdfCommonStyles as commonStyles,
} from "./document-pdf-shared";
import {
  FILLED_GRADE_FORM_COLUMN_WIDTHS as widths,
  filledGradeFormPdfStyles as styles,
} from "./filled-grade-form-pdf-styles";
import type { FilledGradeFormDocumentModel } from "./types";

const GRADE_SCALE = "A >= 85 | B+ >= 75 | B >= 65 | C+ >= 55 | C >= 45 | D >= 35 | E < 35";

function KopSection({ model }: { model: FilledGradeFormDocumentModel }) {
  const { context } = model;

  return (
    <DocumentKopShell documentTitle={FILLED_GRADE_FORM_DOCUMENT_TITLE}>
      <View style={commonStyles.metaRow}>
        <Text style={commonStyles.metaCol}>Semester: {formatSemesterLabel(context)}</Text>
        <Text style={commonStyles.metaCol}>Nama Kelas &amp; Angkatan: {context.name}</Text>
      </View>
      <View style={commonStyles.metaRow}>
        <Text style={commonStyles.metaCol}>Program Studi: {context.program.name}</Text>
        <Text style={commonStyles.metaCol}>Mata Kuliah: {formatCourseLabel(context)}</Text>
      </View>
      <View style={commonStyles.metaRow}>
        <Text style={commonStyles.metaCol}>Dosen PJMK: {formatPjmkSummary(context)}</Text>
        <Text style={commonStyles.metaCol}>Dosen Pengampu: {formatLecturersSummary(context)}</Text>
      </View>
    </DocumentKopShell>
  );
}

function TableHeaderCell({ width, children }: { width: number; children: string }) {
  return (
    <View style={[styles.cellBase, { width }]}>
      <Text style={styles.headerText}>{children}</Text>
    </View>
  );
}

function TableHeaderRow() {
  return (
    <View fixed style={styles.tableHeader}>
      <TableHeaderCell width={widths.no}>No</TableHeaderCell>
      <TableHeaderCell width={widths.nim}>NIM</TableHeaderCell>
      <TableHeaderCell width={widths.name}>Nama Mahasiswa</TableHeaderCell>
      <TableHeaderCell width={widths.numericGrade}>Nilai Angka (0–100)</TableHeaderCell>
      <TableHeaderCell width={widths.letterGrade}>Nilai Huruf (A/B+/B/C+/C/D/E)</TableHeaderCell>
      <TableHeaderCell width={widths.notes}>Status Kelulusan / Catatan</TableHeaderCell>
    </View>
  );
}

function StudentDataRow({
  index,
  student,
}: {
  index: number;
  student: FilledGradeFormDocumentModel["students"][number];
}) {
  return (
    <View wrap={false} style={styles.studentRow}>
      <View style={[styles.cellBase, styles.centeredCell, { width: widths.no }]}>
        <Text>{index + 1}</Text>
      </View>
      <View style={[styles.cellBase, { width: widths.nim }]}>
        <Text>{student.nim}</Text>
      </View>
      <View style={[styles.cellBase, { width: widths.name }]}>
        <Text>{student.name}</Text>
      </View>
      <View style={[styles.cellBase, styles.centeredCell, { width: widths.numericGrade }]}>
        <Text>{formatNumericGrade(student.numericGrade)}</Text>
      </View>
      <View style={[styles.cellBase, styles.centeredCell, { width: widths.letterGrade }]}>
        <Text>{formatLetterGrade(student.letterGrade)}</Text>
      </View>
      <View style={[styles.cellBase, { width: widths.notes }]} />
    </View>
  );
}

type SignatureSlot = { role: string; lecturer: AssignedLecturer | null };

function SignatureSlotView({ slot }: { slot: SignatureSlot }) {
  return (
    <View wrap={false} style={styles.signatureSlot}>
      <Text>{slot.role}</Text>
      <View style={commonStyles.signatureGap} />
      <Text style={commonStyles.signatureName}>{formatSignatureName(slot.lecturer)}</Text>
      <Text>{formatSignatureNip(slot.lecturer)}</Text>
    </View>
  );
}

function SignatureSection({ model }: { model: FilledGradeFormDocumentModel }) {
  const lecturers = model.context.lecturers.length > 0 ? model.context.lecturers : [null];

  const slots: SignatureSlot[] = [
    ...lecturers.map((lecturer) => ({ role: "Dosen Pengampu,", lecturer })),
    { role: "Dosen PJMK,", lecturer: model.context.pjmk },
  ];

  return (
    <View style={styles.signatureGrid}>
      {slots.map((slot, index) => (
        <SignatureSlotView key={slot.lecturer?.assignmentId ?? `signature-${index}`} slot={slot} />
      ))}
    </View>
  );
}

function FilledGradeFormDocument({ model }: { model: FilledGradeFormDocumentModel }) {
  return (
    <Document title={`Formulir Nilai - ${model.context.name} - ${model.context.course.name}`}>
      <Page size="A4" orientation="portrait" style={commonStyles.page}>
        <DocumentRunningHeader
          title={`FORMULIR NILAI TERISI · ${model.context.name} · ${formatCourseLabel(model.context)}`}
        />
        <KopSection model={model} />
        <View style={styles.table}>
          <TableHeaderRow />
          {model.students.map((student, index) => (
            <StudentDataRow key={student.studentId} index={index} student={student} />
          ))}
        </View>
        <Text style={styles.gradeScale}>{GRADE_SCALE}</Text>
        <SignatureSection model={model} />
        <DocumentPageFooter context={model.context} />
      </Page>
    </Document>
  );
}

export async function renderFilledGradeFormPdf(
  model: FilledGradeFormDocumentModel,
): Promise<Uint8Array> {
  return new Uint8Array(await renderToBuffer(<FilledGradeFormDocument model={model} />));
}
