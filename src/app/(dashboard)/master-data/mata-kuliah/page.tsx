import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import {
  mataKuliahFixtureReferences,
  mataKuliahFixtures,
  mataKuliahPrograms,
} from "./mata-kuliah-fixtures";
import { MataKuliahScreen } from "./mata-kuliah-screen";

export default async function MataKuliahPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <MataKuliahScreen
      initialCourses={mataKuliahFixtures}
      programs={mataKuliahPrograms}
      referencedCourseIds={mataKuliahFixtureReferences}
    />
  );
}
