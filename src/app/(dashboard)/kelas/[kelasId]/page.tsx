import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { ScaffoldPage } from "@/components/scaffold-page";

export default async function ClassDetailPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <ScaffoldPage
      description="Informasi kelas, semester, Mata Kuliah, dan jumlah peserta akan ditampilkan di sini."
      links={[
        { href: "/kelas/demo/mahasiswa", label: "Mahasiswa" },
        { href: "/kelas/demo/dosen", label: "Dosen" },
        { href: "/kelas/demo/nilai", label: "Nilai" },
        { href: "/kelas/demo/arsip", label: "Arsip" },
      ]}
      title="Detail Kelas"
    />
  );
}
