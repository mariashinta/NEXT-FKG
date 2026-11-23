import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { ScaffoldPage } from "@/components/scaffold-page";

export default async function DhkPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <ScaffoldPage
      description="Pratinjau dan unduhan Daftar Hadir Kuliah akan ditampilkan di sini."
      links={[{ href: "/kelas/demo", label: "Kembali ke Detail Kelas" }]}
      title="Daftar Hadir Kuliah"
    />
  );
}
