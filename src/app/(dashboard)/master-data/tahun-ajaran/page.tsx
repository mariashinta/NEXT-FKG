import { ScaffoldPage } from "@/components/scaffold-page";

export default function SemesterPage(): React.JSX.Element {
  return (
    <ScaffoldPage
      description="Daftar semester dan status aktifnya akan ditampilkan di sini."
      links={[{ href: "/kelas", label: "Buka Kelas" }]}
      title="Tahun Ajaran"
    />
  );
}
