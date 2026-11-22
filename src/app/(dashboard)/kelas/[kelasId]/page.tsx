import { ScaffoldPage } from "@/components/scaffold-page";

export default function ClassDetailPage(): React.JSX.Element {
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
