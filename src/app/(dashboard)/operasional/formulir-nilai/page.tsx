import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";

export default async function OperationalGradeDocumentPage(): Promise<never> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  redirect("/kelas");
}
