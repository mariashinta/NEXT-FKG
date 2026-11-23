import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { ScaffoldPage } from "@/components/scaffold-page";

export default async function ArchiveVerificationPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <ScaffoldPage
      description="Ringkasan kelengkapan dan riwayat arsip akan ditampilkan di sini."
      links={[{ href: "/kelas", label: "Buka daftar kelas" }]}
      title="Verifikasi Arsip"
    />
  );
}
