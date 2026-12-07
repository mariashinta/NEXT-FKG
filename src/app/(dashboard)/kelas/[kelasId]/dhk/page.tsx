import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { operationalDocumentsService } from "@/server/operational-documents";
import { requireAdministrator } from "@/server/identity";
import { DhkDocumentScreen } from "./dhk-document-screen";

type DhkPageProps = {
  params: Promise<{ kelasId: string }>;
};

export default async function DhkPage({ params }: DhkPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) redirect("/login");

  const { kelasId } = await params;
  const parsedId = z.uuid().safeParse(kelasId);

  if (!parsedId.success) notFound();

  const result = await operationalDocumentsService.getDocumentModel(identity.data, {
    classId: parsedId.data,
    kind: "dhk",
  });

  if (!result.ok) {
    if (result.error.code === "NOT_FOUND") notFound();

    return (
      <DhkDocumentScreen classId={parsedId.data} errorMessage={result.error.message} model={null} />
    );
  }

  if (result.data.kind !== "dhk") notFound();

  return <DhkDocumentScreen classId={parsedId.data} errorMessage={null} model={result.data} />;
}
