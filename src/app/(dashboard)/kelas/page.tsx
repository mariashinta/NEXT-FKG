import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { ScaffoldPage } from "@/components/scaffold-page";

export default async function ClassesPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <ScaffoldPage
      description="Daftar kelas dan filter semester akan ditampilkan di sini."
      links={[
        { href: "/master-data/tahun-ajaran", label: "Tahun Ajaran" },
        { href: "/kelas/demo", label: "Contoh detail kelas" },
      ]}
      title="Kelas"
    />
  );
}
