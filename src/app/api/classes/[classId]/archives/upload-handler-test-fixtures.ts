import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

export const uploadHandlerTestActor = actorResult.data;
export const uploadHandlerTestOrigin = "http://127.0.0.1:3100";
export const uploadHandlerClassAId = "11111111-1111-4111-8111-111111111111";
export const uploadHandlerMissingClassId = "33333333-3333-4333-8333-333333333333";
export const uploadHandlerPdfBytes = new TextEncoder().encode("%PDF-1.7 route handler payload");

export const uploadHandlerOtherPdfBytes = new TextEncoder().encode(
  "%PDF-1.7 different route byte!",
);

export function createUploadMultipartRequest(
  classId: string,
  formData: FormData,
  origin = uploadHandlerTestOrigin,
): Request {
  return new Request(`${uploadHandlerTestOrigin}/api/classes/${classId}/archives`, {
    method: "POST",
    headers: { origin },
    body: formData,
  });
}

export function buildValidUploadForm(requestId: string, file: File, kind = "dhk"): FormData {
  const formData = new FormData();
  formData.append("kind", kind);
  formData.append("requestId", requestId);
  formData.append("file", file);

  return formData;
}
