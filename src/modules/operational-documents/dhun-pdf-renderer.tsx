import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { AssignedLecturer } from "@/modules/classes";
import { DHUN_COLUMN_WIDTHS, dhunPdfStyles as styles } from "./dhun-pdf-styles";
import {
  DHUN_DOCUMENT_TITLE,
  formatCourseLabel,
  formatExamTypeLabel,
  formatExamTypeShort,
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
import type { DhunDocumentModel, DocumentStudent } from "./types";

function KopSection({ model }: { model: DhunDocumentModel }) {
  const { context } = model;

  return (
    <DocumentKopShell documentTitle={DHUN_DOCUMENT_TITLE}>
      <View style={commonStyles.metaRow}>
        <Text style={commonStyles.metaCol}>Jenis Ujian: {formatExamTypeLabel(model.examType)}</Text>
        <Text style={commonStyles.metaCol}>Semester: {formatSemesterLabel(context)}</Text>
      </View>
      <View style={commonStyles.metaRow}>
        <Text style={commonStyles.metaCol}>Program Studi: {context.program.name}</Text>
        <Text style={commonStyles.metaCol}>Nama Kelas &amp; Angkatan: {context.name}</Text>
      </View>
      <View style={commonStyles.metaRow}>
        <Text style={commonStyles.metaCol}>Mata Kuliah: {formatCourseLabel(context)}</Text>
        <Text style={commonStyles.metaCol}>Dosen PJMK: {formatPjmkSummary(context)}</Text>
      </View>
      <View style={commonStyles.metaRow}>
        <Text style={commonStyles.metaCol}>
          Dosen Pengampu / Penguji: {formatLecturersSummary(context)}
        </Text>
      </View>
    </DocumentKopShell>
  );
}

function TableHeaderRow() {
  return (
    <View fixed style={styles.tableHeader}>
      <View style={[styles.cellBase, { width: DHUN_COLUMN_WIDTHS.no }]}>
        <Text style={styles.headerText}>No</Text>
      </View>
      <View style={[styles.cellBase, { width: DHUN_COLUMN_WIDTHS.nim }]}>
        <Text style={styles.headerText}>NIM</Text>
      </View>
      <View style={[styles.cellBase, { width: DHUN_COLUMN_WIDTHS.name }]}>
        <Text style={styles.headerText}>Nama Mahasiswa</Text>
      </View>
      <View style={[styles.cellBase, { width: DHUN_COLUMN_WIDTHS.signature }]}>
        <Text style={styles.headerText}>Tanda Tangan Mahasiswa (Ujian)</Text>
      </View>
      <View style={[styles.cellBase, { width: DHUN_COLUMN_WIDTHS.numericGrade }]}>
        <Text style={styles.headerText}>Nilai Angka</Text>
      </View>
      <View style={[styles.cellBase, { width: DHUN_COLUMN_WIDTHS.letterGrade }]}>
        <Text style={styles.headerText}>Nilai Huruf</Text>
      </View>
      <View style={[styles.cellBase, { width: DHUN_COLUMN_WIDTHS.notes }]}>
        <Text style={styles.headerText}>Catatan / Keterangan</Text>
      </View>
    </View>
  );
}

function StudentDataRow({ index, student }: { index: number; student: DocumentStudent }) {
  return (
    <View wrap={false} style={styles.studentRow}>
      <View style={[styles.cellBase, styles.centeredCell, { width: DHUN_COLUMN_WIDTHS.no }]}>
        <Text>{index + 1}</Text>
      </View>
      <View style={[styles.cellBase, { width: DHUN_COLUMN_WIDTHS.nim }]}>
        <Text>{student.nim}</Text>
      </View>
      <View style={[styles.cellBase, { width: DHUN_COLUMN_WIDTHS.name }]}>
        <Text>{student.name}</Text>
      </View>
      <View style={[styles.cellBase, { width: DHUN_COLUMN_WIDTHS.signature }]} />
      <View
        style={[styles.cellBase, styles.centeredCell, { width: DHUN_COLUMN_WIDTHS.numericGrade }]}
      >
        <Text>{formatNumericGrade(student.numericGrade)}</Text>
      </View>
      <View
        style={[styles.cellBase, styles.centeredCell, { width: DHUN_COLUMN_WIDTHS.letterGrade }]}
      >
        <Text>{formatLetterGrade(student.letterGrade)}</Text>
      </View>
      <View style={[styles.cellBase, { width: DHUN_COLUMN_WIDTHS.notes }]} />
    </View>
  );
}

function ExamMinutesSection({ participantCount }: { participantCount: number }) {
  return (
    <View wrap={false} style={styles.minutesBox}>
      <Text style={styles.minutesTitle}>Berita Acara Ujian</Text>
      <View style={styles.minutesRow}>
        <Text style={styles.minutesItem}>
          Tanggal Ujian: ......................................
        </Text>
        <Text style={styles.minutesItem}>
          Ruang Ujian: ........................................
        </Text>
      </View>
      <View style={styles.minutesRow}>
        <Text style={styles.minutesItem}>Jumlah Peserta Terdaftar: {participantCount}</Text>
        <Text style={styles.minutesItem}>Jumlah Hadir: ..................</Text>
        <Text style={styles.minutesItem}>Jumlah Tidak Hadir: ..................</Text>
      </View>
    </View>
  );
}

function SignatureSlot({
  roleLabel,
  lecturer,
}: {
  roleLabel: string;
  lecturer: AssignedLecturer | null;
}) {
  return (
    <View style={styles.signatureSlot}>
      <Text>{roleLabel}</Text>
      <View style={commonStyles.signatureGap} />
      <Text style={commonStyles.signatureName}>{formatSignatureName(lecturer)}</Text>
      <Text>{formatSignatureNip(lecturer)}</Text>
    </View>
  );
}

function SignatureSection({ model }: { model: DhunDocumentModel }) {
  const pengampuSlots: Array<AssignedLecturer | null> =
    model.context.lecturers.length > 0 ? model.context.lecturers : [null];

  return (
    <View wrap={false} style={styles.signatureGrid}>
      {pengampuSlots.map((lecturer, index) => (
        <SignatureSlot
          key={lecturer ? lecturer.assignmentId : `empty-pengampu-${index}`}
          lecturer={lecturer}
          roleLabel="Dosen Pengampu / Penguji,"
        />
      ))}
      <SignatureSlot lecturer={model.context.pjmk} roleLabel="Dosen PJMK," />
    </View>
  );
}

function DhunDocument({ model }: { model: DhunDocumentModel }) {
  const examShort = formatExamTypeShort(model.examType);

  return (
    <Document title={`DHUN ${examShort} - ${model.context.name} - ${model.context.course.name}`}>
      <Page size="A4" orientation="portrait" style={commonStyles.page}>
        <DocumentRunningHeader
          title={`DAFTAR HADIR UJIAN DAN NILAI (DHUN) · ${examShort} · ${model.context.name} · ${formatCourseLabel(model.context)}`}
        />
        <KopSection model={model} />
        <View style={styles.table}>
          <TableHeaderRow />
          {model.students.map((student, index) => (
            <StudentDataRow key={student.studentId} index={index} student={student} />
          ))}
        </View>
        <ExamMinutesSection participantCount={model.students.length} />
        <SignatureSection model={model} />
        <DocumentPageFooter context={model.context} />
      </Page>
    </Document>
  );
}

export async function renderDhunPdf(model: DhunDocumentModel): Promise<Uint8Array> {
  return new Uint8Array(await renderToBuffer(<DhunDocument model={model} />));
}
