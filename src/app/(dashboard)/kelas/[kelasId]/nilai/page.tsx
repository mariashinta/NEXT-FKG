import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { ScaffoldPage } from "@/components/scaffold-page";

export default async function GradePage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <ScaffoldPage
      description="Lembar nilai dan penyimpanan batch akan ditampilkan di sini."
      links={[{ href: "/kelas/demo", label: "Kembali ke Detail Kelas" }]}
      title="Input Nilai"
    />
  );
}
