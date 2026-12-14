import { attendanceScanSchema } from "@/modules/attendance/client";
import type { AttendanceScan } from "@/modules/attendance";
import type { Result } from "@/modules/shared";
import { z } from "zod";

const errorEnvelopeSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

const successEnvelopeSchema = z.object({ data: attendanceScanSchema });

const fallbackError = {
  code: "INTERNAL_ERROR",
  message: "Scan belum dapat diunggah. Coba lagi.",
} as const;

/** Upload one scan through the private route handler and map its error envelope. */
export async function uploadAttendanceScan(
  classId: string,
  file: File,
): Promise<Result<AttendanceScan>> {
  const body = new FormData();
  body.append("file", file);

  try {
    const response = await fetch(`/api/classes/${classId}/attendance-scans`, {
      method: "POST",
      body,
    });

    const payload: unknown = await response.json().catch(() => null);
    const parsedError = errorEnvelopeSchema.safeParse(payload);
    const parsedSuccess = successEnvelopeSchema.safeParse(payload);

    if (!response.ok) {
      return parsedError.success
        ? { ok: false, error: parsedError.data.error }
        : { ok: false, error: { ...fallbackError } };
    }

    return parsedSuccess.success
      ? { ok: true, data: parsedSuccess.data.data }
      : { ok: false, error: { ...fallbackError } };
  } catch {
    return { ok: false, error: { ...fallbackError } };
  }
}
