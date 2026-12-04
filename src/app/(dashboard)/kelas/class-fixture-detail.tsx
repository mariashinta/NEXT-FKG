"use client";

import { useClassFixtures } from "./class-fixture-provider";
import { ClassDetailScreen } from "./class-detail-screen";

export function ClassFixtureDetail({ classId }: { classId: string }): React.JSX.Element {
  const { classes } = useClassFixtures();
  const classItem = classes.find((candidate) => candidate.id === classId);

  if (!classItem) {
    return (
      <main className="rounded-xl border border-slate-200 bg-white px-5 py-8" role="alert">
        <h1 className="text-lg font-semibold text-slate-900">Kelas tidak ditemukan.</h1>
      </main>
    );
  }

  return <ClassDetailScreen classItem={classItem} />;
}
