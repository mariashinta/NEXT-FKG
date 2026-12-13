import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getDocumentModelAction } from "@/app/actions/operational-documents";
import { requireAdministrator } from "@/server/identity";
import { operationalDocumentsService } from "@/server/operational-documents";
import { loadClassDocumentChrome } from "../documents/load-class-chrome";
import { DhunDocumentScreen } from "./dhun-document-screen";

const dhuSearchParamsSchema = z.object({
  examType: z.enum(["uas", "uts"]).optional().catch(undefined),
});

type DhuPageProps = {
  params: Promise<{ kelasId: string }>;
  searchParams: Promise<{ examType?: string | string[] }>;
};

export default async function DhuPage({
  params,
  searchParams,
}: DhuPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) redirect("/login");

  const { kelasId } = await params;
  const parsedId = z.uuid().safeParse(kelasId);

  if (!parsedId.success) notFound();

  const parsedSearch = dhuSearchParamsSchema.safeParse(await searchParams);
  const initialExamType = parsedSearch.success ? (parsedSearch.data.examType ?? "uas") : "uas";
  const request = { classId: parsedId.data, kind: "dhun" as const, examType: initialExamType };

  const [chrome, result] = await Promise.all([
    loadClassDocumentChrome(identity.data, parsedId.data),
    operationalDocumentsService.getDocumentModel(identity.data, request),
  ]);

  if (!result.ok) {
    if (result.error.code === "NOT_FOUND") notFound();

    return (
      <DhunDocumentScreen
        classId={parsedId.data}
        classItem={chrome.classItem}
        edit={chrome.edit}
        editOptionsError={chrome.editOptionsError}
        initialContext={chrome.classItem}
        initialError={{ code: result.error.code, message: result.error.message }}
        initialExamType={initialExamType}
        initialModel={null}
        onRefresh={getDocumentModelAction}
      />
    );
  }

  if (result.data.kind !== "dhun") notFound();

  return (
    <DhunDocumentScreen
      classId={parsedId.data}
      classItem={chrome.classItem}
      edit={chrome.edit}
      editOptionsError={chrome.editOptionsError}
      initialContext={result.data.context}
      initialError={null}
      initialExamType={result.data.examType}
      initialModel={result.data}
      onRefresh={getDocumentModelAction}
    />
  );
}
