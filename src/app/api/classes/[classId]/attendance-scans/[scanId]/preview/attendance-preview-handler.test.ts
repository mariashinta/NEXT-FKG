import { describe, expect, it } from "vitest";
import { MemoryAttendanceRepository, createAttendanceService } from "@/modules/attendance";
import type { Administrator } from "@/modules/identity";
import { createAttendancePreviewGetHandler } from "./attendance-preview-handler";

const classId = "bcd15fab-903c-4a44-9d90-bef74919953c";
const otherClassId = "cdd15fab-903c-4a44-9d90-bef74919953c";
const scanId = "11111111-1111-4111-8111-111111111111";

const admin: Administrator = {
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
};

function pdf(): File {
  return new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], "scan.pdf", {
    type: "application/pdf",
  });
}

function context(targetClassId = classId) {
  return { params: Promise.resolve({ classId: targetClassId, scanId }) };
}

describe("attendance preview route handler", () => {
  it("SEC-01 refuses unauthenticated requests before reading the scan", async () => {
    const handler = createAttendancePreviewGetHandler({
      async authorize() {
        return {
          ok: false,
          response: Response.json({ error: { code: "UNAUTHENTICATED" } }, { status: 401 }),
        };
      },
      service: {
        async openScan() {
          throw new Error("should not run");
        },
      },
    });

    const response = await handler(new Request("http://localhost"), context());

    expect(response.status).toBe(401);
  });

  it("AC-UI-001.13 serves the selected private scan inline with no-store headers", async () => {
    // Seed through the same repository so the preview stream exists.
    const repository = new MemoryAttendanceRepository({ classes: [classId] });
    const seedService = createAttendanceService(repository, repository);
    const uploaded = await seedService.uploadScan(admin, classId, pdf());

    if (!uploaded.ok) throw new Error("expected a scan");

    const seededHandler = createAttendancePreviewGetHandler({
      async authorize() {
        return { ok: true, administrator: admin };
      },
      service: seedService,
    });

    const response = await seededHandler(new Request("http://localhost"), {
      params: Promise.resolve({ classId, scanId: uploaded.data.id }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toContain("inline");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("AC-UI-001.13 treats a scan from another class as not found", async () => {
    const repository = new MemoryAttendanceRepository({ classes: [classId, otherClassId] });
    const service = createAttendanceService(repository, repository);
    const uploaded = await service.uploadScan(admin, classId, pdf());

    if (!uploaded.ok) throw new Error("expected a scan");

    const handler = createAttendancePreviewGetHandler({
      async authorize() {
        return { ok: true, administrator: admin };
      },
      service,
    });

    const response = await handler(new Request("http://localhost"), {
      params: Promise.resolve({ classId: otherClassId, scanId: uploaded.data.id }),
    });

    expect(response.status).toBe(404);
  });
});
