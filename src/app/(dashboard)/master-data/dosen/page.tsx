import { ScaffoldPage } from "@/components/scaffold-page";

export default function DosenPage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="Daftar Dosen dan impor akan tersedia di sini."
      links={[{ href: "/kelas", label: "Penugasan pada Kelas" }]}
      title="Dosen"
    />
  );
}
