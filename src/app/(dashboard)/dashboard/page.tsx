import { ScaffoldPage } from "@/components/scaffold-page";

export default function DashboardPage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="Ringkasan operasional akan ditampilkan setelah modul Dasbor terhubung."
      links={[
        { href: "/kelas", label: "Kelola kelas" },
        { href: "/arsip/verifikasi", label: "Periksa arsip" },
      ]}
      title="Dasbor"
    />
  );
}
