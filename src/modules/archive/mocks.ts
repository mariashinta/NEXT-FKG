import { archiveCompletenessSchema } from "./schemas";
import type { ArchiveCompleteness } from "./types";

export function mockArchiveCompleteness(): ArchiveCompleteness {
  return archiveCompletenessSchema.parse({
    classCount: 0,
    dhkUploaded: 0,
    dhunUploaded: 0,
    completeClassCount: 0,
  });
}
