import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { ScaffoldPage } from "@/components/scaffold-page";

export default async function ProgramStudiPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <ScaffoldPage
      description="Daftar Program Studi dan pengelolaannya akan ditampilkan di sini."
      links={[
        { href: "/master-data/tahun-ajaran", label: "Tahun Ajaran" },
        { href: "/master-data/mata-kuliah", label: "Mata Kuliah" },
      ]}
      title="Program Studi"
    />
  );
}
