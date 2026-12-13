import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requireAdministrator } from "@/server/identity";
import { attendanceDataService } from "@/server/attendance";
import { AttendancePrintView } from "@/app/(dashboard)/kelas/[kelasId]/dosen/attendance-print-view";

type AttendancePrintPageProps = {
  params: Promise<{ kelasId: string; scanId: string }>;
};

export default async function AttendancePrintPage({
  params,
}: AttendancePrintPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) redirect("/login");

  const rawParams = await params;
  const parsed = z.object({ kelasId: z.uuid(), scanId: z.uuid() }).safeParse(rawParams);

  if (!parsed.success) notFound();

  const scans = await attendanceDataService.listScans(identity.data, parsed.data.kelasId);

  if (!scans.ok) {
    return (
      <main className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-8" role="alert">
        <h1 className="text-lg font-semibold text-rose-900">Scan belum dapat dicetak.</h1>
        <p className="mt-1 text-sm text-rose-800">{scans.error.message}</p>
      </main>
    );
  }

  const scan = scans.data.find((candidate) => candidate.id === parsed.data.scanId);

  if (!scan) notFound();

  return <AttendancePrintView classId={parsed.data.kelasId} scan={scan} />;
}
