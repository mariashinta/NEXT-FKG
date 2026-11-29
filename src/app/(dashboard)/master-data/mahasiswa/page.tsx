import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import {
  mahasiswaFixtures,
  mahasiswaPrograms,
  mahasiswaReferencedStudentIds,
} from "./mahasiswa-fixtures";
import { MahasiswaScreen } from "./mahasiswa-screen";

export default async function MahasiswaPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <MahasiswaScreen
      initialStudents={mahasiswaFixtures}
      programs={mahasiswaPrograms}
      referencedStudentIds={mahasiswaReferencedStudentIds}
    />
  );
}
