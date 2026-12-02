import { redirect } from "next/navigation";
import { MasterDataImportScreen } from "@/components/master-data-import-screen";
import { requireAdministrator } from "@/server/identity";

export default async function LecturerImportPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return <MasterDataImportScreen kind="lecturer" />;
}
