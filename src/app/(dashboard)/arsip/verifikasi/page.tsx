import { ScaffoldPage } from "@/components/scaffold-page";

export default function ArchiveVerificationPage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="Ringkasan kelengkapan dan riwayat arsip akan ditampilkan di sini."
      links={[{ href: "/kelas", label: "Buka daftar kelas" }]}
      title="Verifikasi Arsip"
    />
  );
}
