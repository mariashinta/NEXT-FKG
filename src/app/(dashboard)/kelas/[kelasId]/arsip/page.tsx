import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { ScaffoldPage } from "@/components/scaffold-page";

export default async function ClassArchivePage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <ScaffoldPage
      description="Riwayat unggahan DHK dan DHUN untuk kelas ini akan ditampilkan di sini."
      links={[{ href: "/arsip/verifikasi", label: "Antrean Verifikasi" }]}
      title="Arsip Kelas"
    />
  );
}
