import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { ScaffoldPage } from "@/components/scaffold-page";

export default async function DashboardPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <ScaffoldPage
      description="Ringkasan operasional akan ditampilkan setelah modul Dasbor terhubung."
      links={[
        { href: "/kelas", label: "Kelola kelas" },
        { href: "/arsip/verifikasi", label: "Periksa arsip" },
      ]}
      title="Dasbor"
    />
  );
}
