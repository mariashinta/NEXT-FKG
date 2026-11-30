import { redirect } from "next/navigation";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { requireAdministrator } from "@/server/identity";
import { LecturerScreen } from "./lecturer-screen";
import { lecturerFixtures } from "./lecturer-fixtures";

export default async function DosenPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <NuqsAdapter>
      <LecturerScreen initialLecturers={lecturerFixtures} />
    </NuqsAdapter>
  );
}
