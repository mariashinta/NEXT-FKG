import type { ReactNode } from "react";
import type { ClassContext } from "@/modules/classes";
import { classCard } from "./class-patterns";

export type ClassHeroClass = Pick<
  ClassContext,
  "id" | "name" | "cohortYear" | "semester" | "course" | "program"
>;

type ClassDetailHeroProps = {
  action?: ReactNode;
  classItem: ClassHeroClass;
};

export function ClassDetailHero({ action, classItem }: ClassDetailHeroProps): React.JSX.Element {
  const semester = `${classItem.semester.term} ${classItem.semester.startYear}/${classItem.semester.endYear}`;
  const isActive = classItem.semester.active;

  return (
    <section
      aria-label="Identitas kelas"
      className={`${classCard} flex flex-col gap-3 p-[18px] nav:flex-row nav:items-center nav:justify-between`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-[45px] shrink-0 place-items-center rounded-[13px] bg-blue-pale font-heading text-[13px] font-extrabold text-[#2f6d99]">
          {classItem.program.level}
        </span>
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-2 font-heading text-[14px] font-bold tracking-[-0.2px] text-ink">
            <span className="break-words">{classItem.course.name}</span>
            <span
              className={
                isActive
                  ? "inline-flex items-center gap-[5px] whitespace-nowrap rounded-full bg-ok-soft px-2 py-1 text-[9px] font-extrabold text-ok before:size-[5px] before:rounded-full before:bg-current before:content-['']"
                  : "inline-flex items-center gap-[5px] whitespace-nowrap rounded-full bg-[#eff2f5] px-2 py-1 text-[9px] font-extrabold text-[#506174] before:size-[5px] before:rounded-full before:bg-current before:content-['']"
              }
            >
              {isActive ? "Aktif" : "Tidak aktif"}
            </span>
          </h2>
          <p className="mt-1 break-words text-[10px] leading-4 text-muted">
            <span className="font-bold text-[#506477]">{classItem.name}</span> ·{" "}
            {classItem.course.code} · {classItem.program.name} · {semester}
          </p>
        </div>
      </div>
      {action ? (
        <div className="flex shrink-0 flex-wrap gap-2 [&>*]:w-full nav:[&>*]:w-auto">{action}</div>
      ) : null}
    </section>
  );
}
