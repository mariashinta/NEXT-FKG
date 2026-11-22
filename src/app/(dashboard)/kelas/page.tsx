import { ScaffoldPage } from "@/components/scaffold-page";

export default function ClassesPage(): React.JSX.Element {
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
