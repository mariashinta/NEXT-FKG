import { ScaffoldPage } from "@/components/scaffold-page";

export default function ClassArchivePage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="Riwayat unggahan DHK dan DHUN untuk kelas ini akan ditampilkan di sini."
      links={[{ href: "/arsip/verifikasi", label: "Antrean Verifikasi" }]}
      title="Arsip Kelas"
    />
  );
}
