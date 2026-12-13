import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getDocumentModelAction } from "@/app/actions/operational-documents";
import { requireAdministrator } from "@/server/identity";
import { operationalDocumentsService } from "@/server/operational-documents";
import { loadClassDocumentChrome } from "../documents/load-class-chrome";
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

  const request = { classId: parsedId.data, kind: "dhk" as const };

  const [chrome, result] = await Promise.all([
    loadClassDocumentChrome(identity.data, parsedId.data),
    operationalDocumentsService.getDocumentModel(identity.data, request),
  ]);

  const refreshAction = getDocumentModelAction.bind(null, request);

  if (!result.ok) {
    if (result.error.code === "NOT_FOUND") notFound();

    return (
      <DhkDocumentScreen
        classId={parsedId.data}
        classItem={chrome.classItem}
        edit={chrome.edit}
        editOptionsError={chrome.editOptionsError}
        initialError={{ code: result.error.code, message: result.error.message }}
        initialModel={null}
        onRefresh={refreshAction}
      />
    );
  }

  if (result.data.kind !== "dhk") notFound();

  return (
    <DhkDocumentScreen
      classId={parsedId.data}
      classItem={chrome.classItem}
      edit={chrome.edit}
      editOptionsError={chrome.editOptionsError}
      initialError={null}
      initialModel={result.data}
      onRefresh={refreshAction}
    />
  );
}
