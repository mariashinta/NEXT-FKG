import { ScaffoldPage } from "@/components/scaffold-page";

export default function DhkPage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="Pratinjau dan unduhan Daftar Hadir Kuliah akan ditampilkan di sini."
      links={[{ href: "/kelas/demo", label: "Kembali ke Detail Kelas" }]}
      title="Daftar Hadir Kuliah"
    />
  );
}
