import { describe, expect, it } from "vitest";
import { classRecordMock } from "@/modules/classes";
import { failure } from "@/modules/shared";
import { createDocumentDownloadGetHandler } from "./download-handler";

const classId = classRecordMock.id;

describe("operational document download boundaries", () => {
  it("AC-UMUM.01 rejects unauthenticated and non-admin document downloads without invoking service", async () => {
    const authCases = [
      { status: 401, code: "UNAUTHENTICATED", message: "Sesi tidak berlaku." },
      { status: 403, code: "FORBIDDEN", message: "Akses Administrator diperlukan." },
    ] as const;

    for (const authCase of authCases) {
      let serviceCalls = 0;

      const handler = createDocumentDownloadGetHandler({
        authorize: async () => ({
          ok: false,
          response: Response.json(
            { error: { code: authCase.code, message: authCase.message } },
            { status: authCase.status, headers: { "Cache-Control": "no-store" } },
          ),
        }),
        service: {
          renderDownload: async () => {
            serviceCalls += 1;

            return failure("UNEXPECTED", "should not run");
          },
        },
      });

      const response = await handler(
        new Request(`http://localhost/api/classes/${classId}/documents/dhk?format=pdf`),
        { params: Promise.resolve({ classId, kind: "dhk" }) },
      );

      expect(response.status).toBe(authCase.status);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      await expect(response.json()).resolves.toMatchObject({ error: { code: authCase.code } });
      expect(serviceCalls).toBe(0);
    }
  });
});
