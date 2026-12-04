import Link from "next/link";
import type { ClassContext } from "@/modules/classes";

type ClassDetailScreenProps = {
  classItem: ClassContext;
};

type ClassDetailFieldProps = {
  label: string;
  value: string;
};

function ClassDetailField({ label, value }: ClassDetailFieldProps): React.JSX.Element {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-4">
      <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-2 break-words text-sm font-semibold leading-6 text-slate-900">{value}</dd>
    </div>
  );
}

export function ClassDetailScreen({ classItem }: ClassDetailScreenProps): React.JSX.Element {
  const classPath = "/kelas/" + classItem.id;

  const semester =
    classItem.semester.term + " " + classItem.semester.startYear + "/" + classItem.semester.endYear;

  const program = classItem.program.code + " — " + classItem.program.name;

  const course = classItem.course.code + " — " + classItem.course.name;

  return (
    <main className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-600">
        <Link className="font-semibold text-teal-800 hover:underline" href="/kelas">
          Kelas
        </Link>
        <span aria-hidden="true" className="px-2">
          /
        </span>
        <span>{classItem.name}</span>
      </nav>

      <header className="rounded-2xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Rincian kelas</p>
        <h1 className="mt-2 break-words text-3xl font-bold tracking-tight text-slate-950">
          {classItem.name}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Informasi kelas tersimpan untuk Program Studi, Mata Kuliah, semester, dan Tahun Angkatan
          ini.
        </p>
      </header>

      <nav
        aria-label="Navigasi detail kelas"
        className="flex flex-wrap gap-2 border-b border-slate-200"
      >
        <Link
          aria-current="page"
          className="border-b-2 border-teal-800 px-4 py-3 text-sm font-semibold text-teal-900"
          href={classPath}
        >
          Informasi Kelas
        </Link>
        <Link
          className="px-4 py-3 text-sm font-semibold text-slate-600 hover:text-teal-800"
          href={classPath + "/mahasiswa"}
        >
          Mahasiswa
        </Link>
        <Link
          className="px-4 py-3 text-sm font-semibold text-slate-600 hover:text-teal-800"
          href={classPath + "/dosen"}
        >
          Dosen
        </Link>
        <Link
          className="px-4 py-3 text-sm font-semibold text-slate-600 hover:text-teal-800"
          href={classPath + "/nilai"}
        >
          Nilai
        </Link>
        <Link
          className="px-4 py-3 text-sm font-semibold text-slate-600 hover:text-teal-800"
          href={classPath + "/arsip"}
        >
          Arsip
        </Link>
      </nav>

      <section
        aria-labelledby="class-identity-title"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="mb-5">
          <h2 className="text-lg font-bold text-slate-950" id="class-identity-title">
            Identitas kelas
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Data ini menjadi konteks untuk seluruh kegiatan kelas.
          </p>
        </div>
        <dl className="grid gap-3 sm:grid-cols-2">
          <ClassDetailField label="Nama Kelas" value={classItem.name} />
          <ClassDetailField label="Tahun Angkatan" value={String(classItem.cohortYear)} />
          <ClassDetailField label="Program Studi" value={program} />
          <ClassDetailField label="Mata Kuliah" value={course} />
          <ClassDetailField label="Semester" value={semester} />
        </dl>
      </section>
    </main>
  );
}
