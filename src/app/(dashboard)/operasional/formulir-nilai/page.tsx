import { ScaffoldPage } from "@/components/scaffold-page";

export default function OperationalGradeDocumentPage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="Pratinjau, cetak, dan unduhan Formulir Nilai akan tersedia di sini."
      links={[{ href: "/kelas", label: "Pilih Kelas" }]}
      title="Formulir Nilai"
    />
  );
}
