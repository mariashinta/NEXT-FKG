import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { ScaffoldPage } from "@/components/scaffold-page";

export default async function OperationalGradeDocumentPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <ScaffoldPage
      description="Pratinjau, cetak, dan unduhan Formulir Nilai akan tersedia di sini."
      links={[{ href: "/kelas", label: "Pilih Kelas" }]}
      title="Formulir Nilai"
    />
  );
}
