import { ScaffoldPage } from "@/components/scaffold-page";

export default function GradePage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="Lembar nilai dan penyimpanan batch akan ditampilkan di sini."
      links={[{ href: "/kelas/demo", label: "Kembali ke Detail Kelas" }]}
      title="Input Nilai"
    />
  );
}
