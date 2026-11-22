import { ScaffoldPage } from "@/components/scaffold-page";

export default function ClassStudentsPage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="Roster aktif dan pengelolaan peserta kelas akan ditampilkan di sini."
      links={[{ href: "/kelas/demo", label: "Kembali ke Detail Kelas" }]}
      title="Mahasiswa Kelas"
    />
  );
}
