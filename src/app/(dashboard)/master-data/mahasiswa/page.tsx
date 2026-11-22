import { ScaffoldPage } from "@/components/scaffold-page";

export default function MahasiswaPage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="Daftar Mahasiswa, pencarian, dan impor akan tersedia di sini."
      links={[{ href: "/master-data/program-studi", label: "Program Studi" }]}
      title="Mahasiswa"
    />
  );
}
