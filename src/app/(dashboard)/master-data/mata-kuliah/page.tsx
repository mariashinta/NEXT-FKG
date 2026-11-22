import { ScaffoldPage } from "@/components/scaffold-page";

export default function MataKuliahPage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="Daftar Mata Kuliah dan Program Studi terkait akan ditampilkan di sini."
      links={[{ href: "/master-data/program-studi", label: "Program Studi" }]}
      title="Mata Kuliah"
    />
  );
}
