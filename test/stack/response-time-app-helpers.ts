import { performance } from "node:perf_hooks";
import type { Administrator } from "@/modules/identity";
import type { Result } from "@/modules/shared";
import { gradesDataService } from "@/server/grades";
import type { AuthenticatedAppClient } from "./app-performance-client";
import {
  assertTimingTarget,
  printTimingSummaries,
  type TimingSummary,
} from "./performance-metrics";

export function assertOk<T>(result: Result<T>, label: string): T {
  if (!result.ok) {
    throw new Error(`${label}: ${result.error.code} ${result.error.message}`);
  }

  return result.data;
}

export function assertSummaries(summaries: TimingSummary[]): void {
  printTimingSummaries(summaries);

  for (const summary of summaries) {
    assertTimingTarget(summary);
  }
}

export async function saveGradeThroughAction(
  client: AuthenticatedAppClient,
  actor: Administrator,
  classId: string,
): Promise<number> {
  const sheet = assertOk(
    await gradesDataService.getGradeSheet(actor, classId),
    "grade sheet read before save",
  );

  const row = sheet.rows[0];

  if (!row) throw new Error("The primary class must have an active student.");

  const startedAt = performance.now();

  const result = await client.invokeAction("saveGradeEditsAction", `/kelas/${classId}/nilai`, [
    classId,
    {
      rosterVersion: sheet.rosterVersion,
      edits: [
        {
          studentId: row.studentId,
          revision: row.grade?.revision ?? null,
          method: "angka",
          numericGrade: 80,
        },
      ],
    },
  ]);

  const durationMs = performance.now() - startedAt;

  if (result.status !== 200) throw new Error(`grade save: HTTP ${result.status}`);

  const refreshed = assertOk(
    await gradesDataService.getGradeSheet(actor, classId),
    "grade sheet read after save",
  );

  const refreshedRow = refreshed.rows.find((candidate) => candidate.studentId === row.studentId);

  if (refreshedRow?.grade?.numericGrade !== 80) {
    throw new Error("The grade save action did not persist the numeric grade.");
  }

  return durationMs;
}
