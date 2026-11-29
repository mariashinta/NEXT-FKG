import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { classSemesterIds, semesterFixtures } from "./semester-fixtures";
import { SemesterScreen } from "./semester-screen";

export default async function SemesterPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return <SemesterScreen classSemesterIds={classSemesterIds} initialSemesters={semesterFixtures} />;
}
