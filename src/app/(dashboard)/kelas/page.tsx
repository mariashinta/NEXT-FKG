import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { classCreationOptionsFixture } from "./classes-fixtures";
import { ClassesScreen } from "./classes-screen";

export default async function ClassesPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return <ClassesScreen options={classCreationOptionsFixture} />;
}
