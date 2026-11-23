import { redirect } from "next/navigation";
import { requireAdministrator } from "@/server/identity";
import { ScaffoldPage } from "@/components/scaffold-page";

export default async function DosenPage(): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  return (
    <ScaffoldPage
      description="Daftar Dosen dan impor akan tersedia di sini."
      links={[{ href: "/kelas", label: "Penugasan pada Kelas" }]}
      title="Dosen"
    />
  );
}
