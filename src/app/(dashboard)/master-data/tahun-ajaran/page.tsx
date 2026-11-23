import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { ScaffoldPage } from "@/components/scaffold-page";

export default async function SemesterPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <ScaffoldPage
      description="Daftar semester dan status aktifnya akan ditampilkan di sini."
      links={[{ href: "/kelas", label: "Buka Kelas" }]}
      title="Tahun Ajaran"
    />
  );
}
