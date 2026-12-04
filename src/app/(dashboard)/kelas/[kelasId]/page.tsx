import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requireAdministrator } from "@/server/identity";
import { classContextMock } from "@/modules/classes";
import { ClassFixtureDetail } from "../class-fixture-detail";

type ClassDetailPageProps = {
  params: Promise<{ kelasId: string }>;
};

export default async function ClassDetailPage({
  params,
}: ClassDetailPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const { kelasId } = await params;

  const parsedId = z.uuid().safeParse(kelasId);

  if (!parsedId.success && kelasId !== "demo") notFound();

  return <ClassFixtureDetail classId={parsedId.success ? parsedId.data : classContextMock.id} />;
}
