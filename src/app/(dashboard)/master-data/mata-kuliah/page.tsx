import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { ScaffoldPage } from "@/components/scaffold-page";

export default async function MataKuliahPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <ScaffoldPage
      description="Daftar Mata Kuliah dan Program Studi terkait akan ditampilkan di sini."
      links={[{ href: "/master-data/program-studi", label: "Program Studi" }]}
      title="Mata Kuliah"
    />
  );
}
