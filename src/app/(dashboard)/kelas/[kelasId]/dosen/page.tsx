import { ScaffoldPage } from "@/components/scaffold-page";

export default function ClassLecturersPage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="PJMK dan Dosen Pengampu kelas akan ditampilkan di sini."
      links={[{ href: "/kelas/demo", label: "Kembali ke Detail Kelas" }]}
      title="Penugasan Dosen"
    />
  );
}
