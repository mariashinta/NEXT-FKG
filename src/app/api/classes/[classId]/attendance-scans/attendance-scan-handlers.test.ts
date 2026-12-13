import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { MemoryAttendanceRepository, createAttendanceService } from "@/modules/attendance";
import type { Administrator } from "@/modules/identity";
import { createAttendanceScanHandlers } from "./attendance-scan-handlers";

const classId = "bcd15fab-903c-4a44-9d90-bef74919953c";
const appOrigin = "http://localhost:3000";

beforeAll(() => {
  vi.stubEnv("APP_ORIGIN", appOrigin);
});

afterAll(() => {
  vi.unstubAllEnvs();
});

const admin: Administrator = {
  id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
  fullName: "Admin Akademik",
  role: "admin",
};

function pdfFile(): File {
  return new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])], "scan.pdf", {
    type: "application/pdf",
  });
}

function harness() {
  const repository = new MemoryAttendanceRepository({ classes: [classId] });
  const service = createAttendanceService(repository, repository);
  const revalidated: string[] = [];

  const handlers = createAttendanceScanHandlers({
    async authorize() {
      return { ok: true, administrator: admin };
    },
    service,
    revalidatePath(path) {
      revalidated.push(path);
    },
  });

  return { handlers, revalidated };
}

function context(id = classId) {
  return { params: Promise.resolve({ classId: id }) };
}

describe("attendance scan route handlers", () => {
  it("SEC-01 refuses unauthenticated requests before touching the service", async () => {
    let called = 0;

    const handlers = createAttendanceScanHandlers({
      async authorize() {
        return {
          ok: false,
          response: Response.json({ error: { code: "UNAUTHENTICATED" } }, { status: 401 }),
        };
      },
      service: {
        async listScans() {
          called += 1;

          return { ok: true, data: [] };
        },
        async uploadScan() {
          called += 1;

          return { ok: false, error: { code: "INTERNAL_ERROR", message: "no" } };
        },
      },
    });

    const listResponse = await handlers.listScans(new Request("http://localhost"), context());

    const uploadResponse = await handlers.uploadScan(
      new Request("http://localhost", { method: "POST", body: new FormData() }),
      context(),
    );

    expect(listResponse.status).toBe(401);
    expect(uploadResponse.status).toBe(403);
    expect(called).toBe(0);
  });

  it("SEC-03 rejects an upload without an allowed origin", async () => {
    const { handlers, revalidated } = harness();
    const form = new FormData();
    form.append("file", pdfFile());

    const response = await handlers.uploadScan(
      new Request("http://localhost/api", { method: "POST", body: form }),
      context(),
    );

    expect(response.status).toBe(403);
    expect(revalidated).toEqual([]);
  });

  it("AC-UI-001.13 uploads one file and lists it back for the class", async () => {
    const { handlers, revalidated } = harness();
    const form = new FormData();
    form.append("file", pdfFile());

    const upload = await handlers.uploadScan(
      new Request("http://localhost/api", {
        method: "POST",
        body: form,
        headers: { origin: appOrigin },
      }),
      context(),
    );

    expect(upload.status).toBe(201);

    const list = await handlers.listScans(new Request("http://localhost/api"), context());

    const payload = z
      .object({ data: z.array(z.object({ fileName: z.string() })) })
      .parse(await list.json());

    expect(list.status).toBe(200);
    expect(payload.data.map((scan) => scan.fileName)).toEqual(["scan.pdf"]);
    expect(revalidated).toEqual([`/kelas/${classId}/dosen`]);
  });

  it("AC-UI-001.13 refuses a request with no file or with extra fields", async () => {
    const { handlers } = harness();

    const empty = await handlers.uploadScan(
      new Request("http://localhost/api", {
        method: "POST",
        body: new FormData(),
        headers: { origin: appOrigin },
      }),
      context(),
    );

    const extra = new FormData();
    extra.append("file", pdfFile());
    extra.append("kind", "dhk");

    const extraResponse = await handlers.uploadScan(
      new Request("http://localhost/api", {
        method: "POST",
        body: extra,
        headers: { origin: appOrigin },
      }),
      context(),
    );

    expect(empty.status).toBe(400);
    expect(extraResponse.status).toBe(400);
  });

  it("AC-UI-001.13 returns 413 for a parsed file one byte above 5 MB", async () => {
    const { handlers } = harness();
    const form = new FormData();

    const oversized = new File([new Uint8Array(5_242_881)], "besar.pdf", {
      type: "application/pdf",
    });

    form.append("file", oversized);

    const response = await handlers.uploadScan(
      new Request("http://localhost/api", {
        method: "POST",
        body: form,
        headers: { origin: appOrigin },
      }),
      context(),
    );

    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });
  });

  it("AC-UI-001.13 refuses a body above 5 MB before parsing it", async () => {
    const { handlers } = harness();

    const response = await handlers.uploadScan(
      new Request("http://localhost/api", {
        method: "POST",
        body: "x",
        headers: { origin: appOrigin, "content-length": "6000000" },
      }),
      context(),
    );

    expect(response.status).toBe(413);
  });

  it("AC-UI-001.13 refuses an invalid class id", async () => {
    const { handlers } = harness();

    const response = await handlers.listScans(
      new Request("http://localhost/api"),
      context("not-a-uuid"),
    );

    expect(response.status).toBe(400);
  });
});
