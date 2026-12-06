import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import type { Administrator } from "@/modules/identity";
import type { LecturerDto } from "@/modules/master-data";
import {
  addClassLecturersAction,
  removeClassAssignmentAction,
  setClassPjmkAction,
} from "@/app/actions/classes";
import { requireAdministrator } from "@/server/identity";
import { classesDataService } from "@/server/classes";
import { lecturerDataService } from "@/server/master-data";
import { LecturerAssignmentScreen } from "./lecturer-assignment-screen";

const lecturerPageSize = 100;

type ClassLecturersPageProps = {
  params: Promise<{ kelasId: string }>;
};

async function loadEligibleLecturers(administrator: Administrator) {
  const firstPage = await lecturerDataService.eligibleLecturers(administrator, {
    page: 1,
    limit: lecturerPageSize,
  });

  if (!firstPage.ok) return { ok: false as const, error: firstPage.error };

  const pageCount = Math.ceil(firstPage.data.total / lecturerPageSize);

  const remainingPages = await Promise.all(
    Array.from({ length: Math.max(pageCount - 1, 0) }, (_, index) =>
      lecturerDataService.eligibleLecturers(administrator, {
        page: index + 2,
        limit: lecturerPageSize,
      }),
    ),
  );

  const lecturers: LecturerDto[] = [...firstPage.data.items];

  for (const page of remainingPages) {
    if (!page.ok) return { ok: false as const, error: page.error };
    lecturers.push(...page.data.items);
  }

  return { ok: true as const, data: lecturers };
}

export default async function ClassLecturersPage({
  params,
}: ClassLecturersPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) redirect("/login");

  const { kelasId } = await params;
  const parsedId = z.uuid().safeParse(kelasId);

  if (!parsedId.success) notFound();

  const [classResult, lecturerResult] = await Promise.all([
    classesDataService.getClassContext(identity.data, parsedId.data),
    loadEligibleLecturers(identity.data),
  ]);

  if (!classResult.ok && classResult.error.code === "NOT_FOUND") notFound();

  if (!classResult.ok) {
    return (
      <main className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-8" role="alert">
        <h1 className="text-lg font-semibold text-rose-900">Penugasan dosen belum dapat dimuat.</h1>
        <p className="mt-1 text-sm text-rose-800">{classResult.error.message}</p>
      </main>
    );
  }

  return (
    <LecturerAssignmentScreen
      classItem={classResult.data}
      eligibleLecturers={lecturerResult.ok ? lecturerResult.data : []}
      eligibleLecturersError={lecturerResult.ok ? undefined : lecturerResult.error.message}
      actions={{
        setPjmk: setClassPjmkAction,
        addLecturers: addClassLecturersAction,
        removeAssignment: removeClassAssignmentAction,
      }}
    />
  );
}
