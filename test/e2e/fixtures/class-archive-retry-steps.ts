import { expect, type Page, type Route } from "@playwright/test";
import { z } from "zod";
import {
  VALID_PDF_V2_BYTES,
  parseMultipartUploadFields,
  type ParsedMultipartUpload,
} from "./class-archive-storage-helpers";

const committedUploadResponseSchema = z.object({
  data: z.object({
    status: z.literal("completed"),
    archiveId: z.uuid(),
  }),
});

async function forwardArchiveUploadRequest(
  route: Route,
  fields: ParsedMultipartUpload,
  fallbackBytes: Uint8Array,
) {
  if (fields.hasStreamBytes) {
    return route.fetch();
  }

  const formData = new FormData();
  formData.set("kind", fields.kind);
  formData.set("requestId", fields.requestId);
  formData.set(
    "file",
    new File([Buffer.from(fallbackBytes)], fields.fileName, { type: fields.fileType }),
  );

  const multipartRequest = new Response(formData);
  const bodyBuffer = Buffer.from(await multipartRequest.arrayBuffer());
  const contentType = multipartRequest.headers.get("content-type");

  if (!contentType) {
    throw new Error("Expected generated multipart Content-Type header.");
  }

  return route.fetch({
    postData: bodyBuffer,
    headers: {
      ...route.request().headers(),
      "content-type": contentType,
      "content-length": String(bodyBuffer.byteLength),
    },
  });
}

export async function verifyDhunSecondVersionWithLostResponseRetry(
  page: Page,
  classId: string,
): Promise<void> {
  const statusRegion = page.getByRole("region", { name: "Status arsip kelas" });
  const endpointPattern = `**/api/classes/${classId}/archives`;

  let firstRequestId: string | null = null;
  let retriedRequestId: string | null = null;
  let committedArchiveId: string | null = null;
  let firstAttemptStatus: number | null = null;

  await page.route(endpointPattern, async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();

      return;
    }

    const fields = await parseMultipartUploadFields(
      route.request().postDataBuffer(),
      route.request().headers()["content-type"],
      VALID_PDF_V2_BYTES,
    );

    if (!firstRequestId) {
      firstRequestId = fields.requestId;

      const upstreamResponse = await forwardArchiveUploadRequest(route, fields, VALID_PDF_V2_BYTES);
      firstAttemptStatus = upstreamResponse.status();

      if (firstAttemptStatus === 201) {
        committedArchiveId = committedUploadResponseSchema.parse(await upstreamResponse.json()).data
          .archiveId;
      }

      await route.abort("failed");

      return;
    }

    retriedRequestId = fields.requestId;
    await route.continue();
  });

  await page.getByRole("button", { name: "Unggah dokumen" }).click();

  const uploadDialog = page.getByRole("dialog", { name: "Unggah dokumen" });
  const fileInput = uploadDialog.getByLabel("Berkas dokumen arsip");
  const saveButton = uploadDialog.getByRole("button", { name: "Simpan dokumen" });

  await uploadDialog.getByLabel("Jenis dokumen", { exact: true }).selectOption("dhun");
  await fileInput.setInputFiles({
    name: "DHUN_Revisi.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(VALID_PDF_V2_BYTES),
  });
  await saveButton.click();

  await expect(uploadDialog.getByRole("alert")).toContainText("Penyimpanan arsip gagal.");
  expect(firstAttemptStatus).toBe(201);
  expect(firstRequestId).toBeTruthy();
  expect(committedArchiveId).toBeTruthy();
  await expect(uploadDialog).toContainText("DHUN_Revisi.pdf");

  const retryResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes(`/api/classes/${classId}/archives`) &&
      response.request().method() === "POST",
  );

  await saveButton.click();

  const retryResponse = await retryResponsePromise;
  await page.unroute(endpointPattern);

  expect(retryResponse.status()).toBe(201);
  expect(retriedRequestId).toBe(firstRequestId);
  expect(committedUploadResponseSchema.parse(await retryResponse.json()).data.archiveId).toBe(
    committedArchiveId,
  );

  await expect(uploadDialog).toHaveCount(0);
  await expect(page.getByTestId("archive-upload-success")).toContainText(
    "Dokumen DHUN berhasil diunggah ke kelas ini.",
  );
  await expect(statusRegion.getByTestId("archive-status-dhk")).toHaveText("Sudah Unggah");
  await expect(statusRegion.getByTestId("archive-status-dhun")).toHaveText("Sudah Unggah");
  await expect(statusRegion.getByTestId("archive-completeness")).toHaveText("2/2");
}
