import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getDocumentModelAction } from "@/app/actions/operational-documents";
import type { Administrator } from "@/modules/identity";
import type { DocumentContext } from "@/modules/operational-documents";
import { classesDataService } from "@/server/classes";
import { requireAdministrator } from "@/server/identity";
import { operationalDocumentsService } from "@/server/operational-documents";
import { DhunDocumentScreen } from "./dhun-document-screen";

const dhuSearchParamsSchema = z.object({
  examType: z.enum(["uas", "uts"]).optional().catch(undefined),
});

type DhuPageProps = {
  params: Promise<{ kelasId: string }>;
  searchParams: Promise<{ examType?: string | string[] }>;
};

async function loadEmptyRosterContext(
  administrator: Administrator,
  classId: string,
  errorCode: string,
): Promise<DocumentContext | null> {
  if (errorCode !== "EMPTY_ROSTER") return null;

  const contextResult = await classesDataService.getClassContext(administrator, classId);

  if (!contextResult.ok && contextResult.error.code === "NOT_FOUND") notFound();

  return contextResult.ok ? contextResult.data : null;
}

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
  const result = await operationalDocumentsService.getDocumentModel(identity.data, request);

  if (!result.ok) {
    if (result.error.code === "NOT_FOUND") notFound();

    const initialContext = await loadEmptyRosterContext(
      identity.data,
      parsedId.data,
      result.error.code,
    );

    return (
      <DhunDocumentScreen
        classId={parsedId.data}
        initialContext={initialContext}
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
      initialContext={result.data.context}
      initialError={null}
      initialExamType={result.data.examType}
      initialModel={result.data}
      onRefresh={getDocumentModelAction}
    />
  );
}
