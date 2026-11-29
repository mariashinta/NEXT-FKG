import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import {
  createSemesterAction,
  removeSemesterAction,
  setSemesterActiveAction,
  updateSemesterAction,
} from "@/app/actions/semester";
import { semesterDataService } from "@/server/master-data";
import { SemesterScreen } from "./semester-screen";

export default async function SemesterPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const result = await semesterDataService.list(identity.data, { page: 1, limit: 100 });

  return (
    <SemesterScreen
      actions={{
        create: createSemesterAction,
        remove: removeSemesterAction,
        setActive: setSemesterActiveAction,
        update: updateSemesterAction,
      }}
      initialError={result.ok ? undefined : result.error.message}
      initialSemesters={result.ok ? result.data.items : []}
    />
  );
}
