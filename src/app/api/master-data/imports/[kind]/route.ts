import { createMasterDataService, MemoryMasterDataRepository } from "@/modules/master-data";
import { isScaffoldEnvironment } from "@/server/config";
import { authorizeAdministrator, rejectCrossOriginMutation } from "@/server/identity";
import { z } from "zod";

const service = createMasterDataService(new MemoryMasterDataRepository());

type RouteContext = { params: Promise<{ kind: string }> };

const MAX_IMPORT_SIZE_BYTES = 5_242_880;
const importKindSchema = z.enum(["student", "lecturer"]);
const importFileSchema = z.instanceof(File).refine((file) => file.size > 0);

type ImportFileResult = { ok: true; file: File } | { ok: false; response: Response };

function validationError(message: string): Response {
  return Response.json({ error: { code: "VALIDATION_ERROR", message } }, { status: 400 });
}

async function parseImportFile(request: Request): Promise<ImportFileResult> {
  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return { ok: false, response: validationError("Formulir impor tidak sah.") };
  }

  const parsedFile = importFileSchema.safeParse(formData.get("file"));

  if (!parsedFile.success) {
    return { ok: false, response: validationError("Pilih berkas impor terlebih dahulu.") };
  }

  if (parsedFile.data.size > MAX_IMPORT_SIZE_BYTES) {
    return {
      ok: false,
      response: Response.json(
        { error: { code: "FILE_TOO_LARGE", message: "Ukuran berkas melebihi 5 MB." } },
        { status: 413 },
      ),
    };
  }

  const extension = parsedFile.data.name.toLowerCase().split(".").at(-1);

  if (extension !== "csv" && extension !== "xlsx") {
    return {
      ok: false,
      response: Response.json(
        { error: { code: "UNSUPPORTED_FILE_TYPE", message: "Gunakan berkas CSV atau XLSX." } },
        { status: 415 },
      ),
    };
  }

  return { ok: true, file: parsedFile.data };
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  if (!isScaffoldEnvironment()) {
    return new Response(null, { status: 404 });
  }

  const originRejection = rejectCrossOriginMutation(request);

  if (originRejection) return originRejection;

  const authorization = await authorizeAdministrator();

  if (!authorization.ok) return authorization.response;

  const { kind: rawKind } = await context.params;
  const kind = importKindSchema.safeParse(rawKind);

  if (!kind.success) {
    return validationError("Jenis impor tidak sah.");
  }

  const parsedFile = await parseImportFile(request);

  if (!parsedFile.ok) {
    return parsedFile.response;
  }

  const bytes = new Uint8Array(await parsedFile.file.arrayBuffer());
  const result = await service.importMasterRows(authorization.administrator, kind.data, bytes);

  return Response.json(
    { data: result.ok ? result.data : { inserted: 0, failed: 0, issues: [] } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
