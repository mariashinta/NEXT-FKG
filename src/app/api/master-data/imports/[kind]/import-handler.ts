import {
  createMasterDataService,
  MAX_IMPORT_SIZE_BYTES,
  MemoryMasterDataRepository,
} from "@/modules/master-data";
import type { MasterDataService } from "@/modules/master-data";
import { isScaffoldEnvironment } from "@/server/config";
import { authorizeAdministrator, rejectCrossOriginMutation } from "@/server/identity";
import type { AdministratorAuthorization } from "@/server/identity";
import { z } from "zod";

const service = createMasterDataService(new MemoryMasterDataRepository());

type RouteContext = { params: Promise<{ kind: string }> };

type FormDataResult = { ok: true; formData: FormData } | { ok: false; response: Response };

type ImportFileResult = { ok: true; file: File } | { ok: false; response: Response };

type ImportPostHandlerDependencies = {
  authorize: () => Promise<AdministratorAuthorization>;
  service: Pick<MasterDataService, "importMasterRows">;
};

const maximumMultipartOverheadBytes = 65_536;
const maximumImportRequestBytes = MAX_IMPORT_SIZE_BYTES + maximumMultipartOverheadBytes;
const importKindSchema = z.enum(["student", "lecturer"]);

function validationError(message: string): Response {
  return Response.json(
    { error: { code: "VALIDATION_ERROR", message } },
    { status: 400, headers: { "Cache-Control": "no-store" } },
  );
}

function fileTooLarge(): Response {
  return Response.json(
    { error: { code: "FILE_TOO_LARGE", message: "Ukuran berkas melebihi 5 MB." } },
    { status: 413, headers: { "Cache-Control": "no-store" } },
  );
}

async function readBoundedFormData(request: Request): Promise<FormDataResult> {
  const contentLength = request.headers.get("content-length");

  if (contentLength && Number(contentLength) > maximumImportRequestBytes) {
    return { ok: false, response: fileTooLarge() };
  }

  if (!request.body) {
    return { ok: false, response: validationError("Pilih berkas impor terlebih dahulu.") };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let byteLength = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      byteLength += value.byteLength;

      if (byteLength > maximumImportRequestBytes) {
        await reader.cancel();

        return { ok: false, response: fileTooLarge() };
      }

      chunks.push(value);
    }

    const body = new Uint8Array(byteLength);
    let offset = 0;

    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const contentType = request.headers.get("content-type");

    if (!contentType) {
      return { ok: false, response: validationError("Formulir impor tidak sah.") };
    }

    const formData = await new Response(body, {
      headers: { "Content-Type": contentType },
    }).formData();

    return { ok: true, formData };
  } catch {
    return { ok: false, response: validationError("Formulir impor tidak sah.") };
  } finally {
    reader.releaseLock();
  }
}

async function parseImportFile(request: Request): Promise<ImportFileResult> {
  const formDataResult = await readBoundedFormData(request);

  if (!formDataResult.ok) return formDataResult;

  const formData = formDataResult.formData;
  const fileValues = formData.getAll("file");
  const hasUnexpectedFields = [...formData.keys()].some((key) => key !== "file");

  if (hasUnexpectedFields || fileValues.length !== 1 || !(fileValues[0] instanceof File)) {
    return { ok: false, response: validationError("Pilih satu berkas impor terlebih dahulu.") };
  }

  return { ok: true, file: fileValues[0] };
}

function statusForImportError(code: string): number {
  if (code === "FILE_TOO_LARGE") return 413;

  if (code === "UNSUPPORTED_FILE_TYPE") return 415;

  if (code === "DEPENDENCY_UNAVAILABLE") return 503;

  if (code === "VALIDATION_ERROR") return 400;

  return 500;
}

export function createImportPostHandler({ authorize, service }: ImportPostHandlerDependencies) {
  return async function handlePost(request: Request, context: RouteContext): Promise<Response> {
    if (!isScaffoldEnvironment()) {
      return new Response(null, { status: 404 });
    }

    const originRejection = rejectCrossOriginMutation(request);

    if (originRejection) return originRejection;

    const authorization = await authorize();

    if (!authorization.ok) return authorization.response;

    const { kind: rawKind } = await context.params;
    const kind = importKindSchema.safeParse(rawKind);

    if (!kind.success) {
      return validationError("Jenis impor tidak sah.");
    }

    const parsedFile = await parseImportFile(request);

    if (!parsedFile.ok) return parsedFile.response;

    const result = await service.importMasterRows(
      authorization.administrator,
      kind.data,
      parsedFile.file,
    );

    if (!result.ok) {
      return Response.json(
        { error: result.error },
        {
          status: statusForImportError(result.error.code),
          headers: { "Cache-Control": "no-store" },
        },
      );
    }

    return Response.json({ data: result.data }, { headers: { "Cache-Control": "no-store" } });
  };
}

export const POST = createImportPostHandler({
  authorize: authorizeAdministrator,
  service,
});
