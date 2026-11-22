import { ScaffoldPage } from "@/components/scaffold-page";

export default function DhuPage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="Pratinjau dan unduhan Daftar Hadir Ujian akan ditampilkan di sini."
      links={[{ href: "/kelas/demo", label: "Kembali ke Detail Kelas" }]}
      title="Daftar Hadir Ujian"
    />
  );
}
