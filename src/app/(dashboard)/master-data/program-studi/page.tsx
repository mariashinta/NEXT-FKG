import { ScaffoldPage } from "@/components/scaffold-page";

export default function ProgramStudiPage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="Daftar Program Studi dan pengelolaannya akan ditampilkan di sini."
      links={[
        { href: "/master-data/tahun-ajaran", label: "Tahun Ajaran" },
        { href: "/master-data/mata-kuliah", label: "Mata Kuliah" },
      ]}
      title="Program Studi"
    />
  );
}
