import type { OperationalDocumentModel } from "@/modules/operational-documents";
import styles from "./dhk-preview.module.css";

type DhkDocumentModel = Extract<OperationalDocumentModel, { kind: "dhk" }>;

function semesterLabel(model: DhkDocumentModel): string {
  return `${model.context.semester.term} ${model.context.semester.startYear}/${model.context.semester.endYear}`;
}

function meetingRange(start: number, end: number): number[] {
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function secondHalfMeetings(meetingCount: number): number[] {
  if (meetingCount <= 8) return [];

  return meetingRange(9, meetingCount);
}

function AttendanceTable({ model }: { model: DhkDocumentModel }): React.JSX.Element {
  const firstHalf = meetingRange(1, Math.min(8, model.meetingCount));
  const secondHalf = secondHalfMeetings(model.meetingCount);
  const allMeetings = [...firstHalf, ...secondHalf];

  return (
    <div className={styles.tableViewport}>
      <table aria-label="Daftar Hadir Kuliah 16 pertemuan" className={styles.table}>
        <colgroup>
          <col className={styles.numberColumn} />
          <col className={styles.nimColumn} />
          <col className={styles.nameColumn} />
          {allMeetings.map((number) => (
            <col className={styles.meetingColumn} key={number} />
          ))}
          <col className={styles.signatureColumn} />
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
            <th colSpan={firstHalf.length} scope="colgroup">
              Pertemuan 1 s/d {firstHalf.length}
            </th>
            {secondHalf.length > 0 ? (
              <th colSpan={secondHalf.length} scope="colgroup">
                Pertemuan {secondHalf[0]} s/d {model.meetingCount}
              </th>
            ) : null}
            <th rowSpan={2} scope="col">
              Tanda Tangan
            </th>
            <th rowSpan={2} scope="col">
              Total Hadir
            </th>
            <th rowSpan={2} scope="col">
              Persentase (%)
            </th>
          </tr>
          <tr>
            {allMeetings.map((number) => (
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
              <td className={styles.nameCell}>{student.name}</td>
              {allMeetings.map((number) => (
                <td aria-label={`Pertemuan ${number} ${student.name}`} key={number} />
              ))}
              <td aria-label={`Tanda tangan ${student.name}`} />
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
            {allMeetings.map((number) => (
              <td aria-label={`Tanggal pertemuan ${number}`} key={number} />
            ))}
            <td colSpan={3} />
          </tr>
          <tr>
            <th colSpan={3} scope="row">
              Paraf Dosen Pengampu
            </th>
            {allMeetings.map((number) => (
              <td aria-label={`Paraf pertemuan ${number}`} key={number} />
            ))}
            <td colSpan={3} />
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
    <div className="overflow-x-auto rounded-[10px] border border-[#dce4eb] bg-[#f8fafb] p-[17px]">
      <article aria-label="Isi dokumen DHK" className={styles.printRoot}>
        <div className={styles.paper}>
          <header className={styles.paperHeader}>
            <strong>FAKULTAS KEDOKTERAN GIGI</strong>
            <strong>DAFTAR HADIR KULIAH (DHK)</strong>
            <span>Program Pascasarjana dan Spesialis · Semester {semesterLabel(model)}</span>
          </header>

          <dl className={styles.metadata}>
            <div>
              <dt>Mata kuliah:</dt>
              <dd>
                {context.course.code} — {context.course.name}
              </dd>
            </div>
            <div>
              <dt>Kelas:</dt>
              <dd>{context.name}</dd>
            </div>
            <div>
              <dt>Program studi:</dt>
              <dd>{context.program.name}</dd>
            </div>
            <div>
              <dt>PJMK:</dt>
              <dd>
                {context.pjmk
                  ? `${context.pjmk.lecturer.name} (${context.pjmk.lecturer.department})`
                  : "Belum ditetapkan"}
              </dd>
            </div>
            <div>
              <dt>Dosen Pengampu:</dt>
              <dd>{lecturerNames || "Belum ditetapkan"}</dd>
            </div>
            <div>
              <dt>Waktu:</dt>
              <dd>{model.meetingCount} Kali Pertemuan Tatap Muka</dd>
            </div>
          </dl>
          <AttendanceTable model={model} />
          <SignatureSection model={model} />
        </div>
      </article>
    </div>
  );
}
