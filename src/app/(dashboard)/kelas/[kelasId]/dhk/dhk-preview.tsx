import type { OperationalDocumentModel } from "@/modules/operational-documents";
import styles from "./dhk-preview.module.css";

type DhkDocumentModel = Extract<OperationalDocumentModel, { kind: "dhk" }>;

function semesterLabel(model: DhkDocumentModel): string {
  return `${model.context.semester.term} ${model.context.semester.startYear}/${model.context.semester.endYear}`;
}

function AttendanceTable({ model }: { model: DhkDocumentModel }): React.JSX.Element {
  const meetingNumbers = Array.from({ length: model.meetingCount }, (_, index) => index + 1);

  return (
    <div className={styles.tableViewport}>
      <table aria-label="Daftar Hadir Kuliah 16 pertemuan" className={styles.table}>
        <colgroup>
          <col className={styles.numberColumn} />
          <col className={styles.nimColumn} />
          <col className={styles.nameColumn} />
          {meetingNumbers.map((number) => (
            <col className={styles.meetingColumn} key={number} />
          ))}
          <col className={styles.totalColumn} />
          <col className={styles.percentColumn} />
        </colgroup>
        <thead>
          <tr>
            <th rowSpan={2} scope="col">
              No
            </th>
            <th rowSpan={2} scope="col">
              NIM
            </th>
            <th rowSpan={2} scope="col">
              Nama Mahasiswa
            </th>
            <th colSpan={model.meetingCount} scope="colgroup">
              Pertemuan 1 s/d {model.meetingCount}
            </th>
            <th rowSpan={2} scope="col">
              Total Hadir
            </th>
            <th rowSpan={2} scope="col">
              Persentase (%)
            </th>
          </tr>
          <tr>
            {meetingNumbers.map((number) => (
              <th key={number} scope="col">
                {number}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {model.students.map((student, index) => (
            <tr key={student.studentId}>
              <td>{index + 1}</td>
              <td>{student.nim}</td>
              <td>{student.name}</td>
              {meetingNumbers.map((number) => (
                <td aria-label={`Pertemuan ${number} ${student.name}`} key={number} />
              ))}
              <td />
              <td />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th colSpan={3} scope="row">
              Tanggal Pelaksanaan
            </th>
            {meetingNumbers.map((number) => (
              <td aria-label={`Tanggal pertemuan ${number}`} key={number} />
            ))}
            <td colSpan={2} />
          </tr>
          <tr>
            <th colSpan={3} scope="row">
              Paraf Dosen Pengampu
            </th>
            {meetingNumbers.map((number) => (
              <td aria-label={`Paraf pertemuan ${number}`} key={number} />
            ))}
            <td colSpan={2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function SignatureSection({ model }: { model: DhkDocumentModel }): React.JSX.Element {
  const pjmk = model.context.pjmk?.lecturer;

  return (
    <section aria-label="Tanda tangan Dosen PJMK" className={styles.signature}>
      <p>Mengetahui / Mengesahkan,</p>
      <p>Dosen PJMK,</p>
      <div aria-hidden="true" className={styles.signatureGap} />
      <p>{pjmk ? `( ${pjmk.name} )` : "( .................................................. )"}</p>
      <p>NIP: {pjmk?.nip ?? "..............................................."}</p>
    </section>
  );
}

export function DhkPreview({ model }: { model: DhkDocumentModel }): React.JSX.Element {
  const { context } = model;
  const lecturerNames = context.lecturers.map(({ lecturer }) => lecturer.name).join(", ");

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
      <article aria-label="Isi dokumen DHK" className={styles.printRoot}>
        <div className={styles.paper}>
          <header className={styles.paperHeader}>
            <p>FAKULTAS KEDOKTERAN GIGI — PROGRAM PASCASARJANA &amp; SPESIALIS</p>
            <p>SISTEM INFORMASI OPERASIONAL AKADEMIK</p>
            <h3>DAFTAR HADIR KULIAH (DHK)</h3>
          </header>

          <dl className={styles.metadata}>
            <div>
              <dt>Semester</dt>
              <dd>{semesterLabel(model)}</dd>
            </div>
            <div>
              <dt>Program Studi</dt>
              <dd>{context.program.name}</dd>
            </div>
            <div>
              <dt>Mata Kuliah</dt>
              <dd>
                {context.course.code} — {context.course.name}
              </dd>
            </div>
            <div>
              <dt>Nama Kelas &amp; Angkatan</dt>
              <dd>{context.name}</dd>
            </div>
            <div>
              <dt>Dosen PJMK</dt>
              <dd>
                {context.pjmk
                  ? `${context.pjmk.lecturer.name} (${context.pjmk.lecturer.department})`
                  : "Belum ditetapkan"}
              </dd>
            </div>
            <div>
              <dt>Pengampu</dt>
              <dd>{lecturerNames || "Belum ditetapkan"}</dd>
            </div>
          </dl>
          <AttendanceTable model={model} />
          <SignatureSection model={model} />
        </div>
      </article>
    </div>
  );
}
