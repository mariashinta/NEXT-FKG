import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import {
  DHK_COLUMN_WIDTHS,
  DHK_LEFT_SPAN_WIDTH,
  DHK_MEETINGS_SPAN_WIDTH,
  DHK_RECAP_SPAN_WIDTH,
  dhkPdfStyles as styles,
} from "./dhk-pdf-styles";
import {
  DHK_DOCUMENT_TITLE,
  DHK_INSTITUTION_TITLE,
  DHK_SYSTEM_SUBTITLE,
  formatCourseLabel,
  formatLecturersSummary,
  formatPjmkSummary,
  formatSemesterLabel,
  formatSignatureName,
  formatSignatureNip,
} from "./document-metadata";
import type { DhkDocumentModel } from "./types";

const meetingNumbers = Array.from({ length: 16 }, (_, index) => index + 1);

function KopSection({ model }: { model: DhkDocumentModel }) {
  const { context } = model;

  return (
    <View style={styles.kopContainer}>
      <Text style={styles.kopInstitution}>{DHK_INSTITUTION_TITLE}</Text>
      <Text style={styles.kopSubtitle}>{DHK_SYSTEM_SUBTITLE}</Text>
      <Text style={styles.kopDocTitle}>{DHK_DOCUMENT_TITLE}</Text>
      <View style={styles.metaRow}>
        <Text style={styles.metaCol}>Semester: {formatSemesterLabel(context)}</Text>
        <Text style={styles.metaCol}>Program Studi: {context.program.name}</Text>
      </View>
      <View style={styles.metaRow}>
        <Text style={styles.metaCol}>Mata Kuliah: {formatCourseLabel(context)}</Text>
        <Text style={styles.metaCol}>Nama Kelas &amp; Angkatan: {context.name}</Text>
      </View>
      <View style={styles.metaRow}>
        <Text style={styles.metaCol}>Dosen PJMK: {formatPjmkSummary(context)}</Text>
        <Text style={styles.metaCol}>Pengampu: {formatLecturersSummary(context)}</Text>
      </View>
    </View>
  );
}

function TableHeaderRow() {
  return (
    <View fixed style={styles.tableHeader}>
      <View style={[styles.cellBase, { width: DHK_COLUMN_WIDTHS.no }]}>
        <Text style={styles.headerText}>No</Text>
      </View>
      <View style={[styles.cellBase, { width: DHK_COLUMN_WIDTHS.nim }]}>
        <Text style={styles.headerText}>NIM</Text>
      </View>
      <View style={[styles.cellBase, { width: DHK_COLUMN_WIDTHS.name }]}>
        <Text style={styles.headerText}>Nama Mahasiswa</Text>
      </View>
      <View style={{ width: DHK_MEETINGS_SPAN_WIDTH }}>
        <View style={styles.meetingGroupHeader}>
          <Text style={styles.headerText}>Pertemuan 1 s/d 16</Text>
        </View>
        <View style={styles.meetingSubRow}>
          {meetingNumbers.map((number) => (
            <View key={number} style={styles.meetingSubCell}>
              <Text style={styles.headerText}>{number}</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={[styles.cellBase, { width: DHK_COLUMN_WIDTHS.total }]}>
        <Text style={styles.headerText}>Total Hadir</Text>
      </View>
      <View style={[styles.cellBase, { width: DHK_COLUMN_WIDTHS.percent }]}>
        <Text style={styles.headerText}>Persentase (%)</Text>
      </View>
    </View>
  );
}

function StudentDataRow({ index, nim, name }: { index: number; nim: string; name: string }) {
  return (
    <View wrap={false} style={styles.studentRow}>
      <View style={[styles.cellBase, { width: DHK_COLUMN_WIDTHS.no, alignItems: "center" }]}>
        <Text>{index + 1}</Text>
      </View>
      <View style={[styles.cellBase, { width: DHK_COLUMN_WIDTHS.nim }]}>
        <Text>{nim}</Text>
      </View>
      <View style={[styles.cellBase, { width: DHK_COLUMN_WIDTHS.name }]}>
        <Text>{name}</Text>
      </View>
      {meetingNumbers.map((number) => (
        <View key={number} style={[styles.cellBase, { width: DHK_COLUMN_WIDTHS.meeting }]} />
      ))}
      <View style={[styles.cellBase, { width: DHK_COLUMN_WIDTHS.total }]} />
      <View style={[styles.cellBase, { width: DHK_COLUMN_WIDTHS.percent }]} />
    </View>
  );
}

function ManualFooterRow({ label }: { label: string }) {
  return (
    <View wrap={false} style={styles.row}>
      <View style={[styles.footerLabelCell, { width: DHK_LEFT_SPAN_WIDTH }]}>
        <Text style={styles.footerLabelText}>{label}</Text>
      </View>
      {meetingNumbers.map((number) => (
        <View
          key={number}
          style={[styles.cellBase, { width: DHK_COLUMN_WIDTHS.meeting, minHeight: 20 }]}
        />
      ))}
      <View style={[styles.cellBase, { width: DHK_RECAP_SPAN_WIDTH }]} />
    </View>
  );
}

function SignatureSection({ model }: { model: DhkDocumentModel }) {
  return (
    <View wrap={false} style={styles.signatureBlock}>
      <Text>Mengetahui / Mengesahkan,</Text>
      <Text>Dosen PJMK,</Text>
      <View style={styles.signatureGap} />
      <Text style={styles.signatureName}>{formatSignatureName(model.context.pjmk)}</Text>
      <Text>{formatSignatureNip(model.context.pjmk)}</Text>
    </View>
  );
}

function DhkDocument({ model }: { model: DhkDocumentModel }) {
  return (
    <Document title={`DHK - ${model.context.name} - ${model.context.course.name}`}>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <View fixed style={styles.runningHeader}>
          <Text style={styles.runningHeaderTitle}>
            DAFTAR HADIR KULIAH (DHK) · {model.context.name} · {formatCourseLabel(model.context)}
          </Text>
          <Text
            style={styles.runningHeaderPage}
            render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`}
          />
        </View>
        <KopSection model={model} />
        <View style={styles.table}>
          <TableHeaderRow />
          {model.students.map((student, index) => (
            <StudentDataRow
              key={student.studentId}
              index={index}
              nim={student.nim}
              name={student.name}
            />
          ))}
          <ManualFooterRow label="Tanggal Pelaksanaan" />
          <ManualFooterRow label="Paraf Dosen Pengampu" />
        </View>
        <SignatureSection model={model} />
        <View fixed style={styles.pageFooter}>
          <Text>Semester {formatSemesterLabel(model.context)}</Text>
          <Text>{model.context.program.name}</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function renderDhkPdf(model: DhkDocumentModel): Promise<Uint8Array> {
  return new Uint8Array(await renderToBuffer(<DhkDocument model={model} />));
}
